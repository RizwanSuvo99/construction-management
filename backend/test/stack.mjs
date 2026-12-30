// Seeded copies of the database, each with its own API server, for tests. The development database is never touched.
import { config } from "dotenv";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const { Client } = createRequire(import.meta.resolve("@prisma/adapter-pg"))("pg");
const root = path.resolve(import.meta.dirname, "..");
config({ path: path.join(root, ".env"), quiet: true });

export async function createStack() {
  if (!process.env.DATABASE_URL) throw new Error("backend/.env is missing. Run `npm run setup` in backend first.");
  const run = `nirman_test_${process.pid}`;
  const urlOf = (database) => Object.assign(new URL(process.env.DATABASE_URL), { pathname: `/${database}` }).href;
  const uploads = fs.mkdtempSync(path.join(os.tmpdir(), "nirman-test-"));
  const base = { ...process.env, NODE_ENV: "test", SEED_PASSWORD: "Test-password-1", SEED_SAMPLE_DATA: "true", ADMIN_NAME: "Anwarul Kabir", ADMIN_EMAIL: "anwarul@nirmanledger.example", ALLOW_SAMPLE_RESET: "true", COOKIE_SECURE: "false" };
  const admin = new Client({ connectionString: urlOf("postgres") });
  await admin.connect();
  const made = [];
  const create = async (name, template) => {
    await admin.query(`CREATE DATABASE "${name}"${template ? ` TEMPLATE "${template}"` : ""}`);
    made.push(name);
  };
  const template = `${run}_template`;

  async function close() {
    for (const name of made) await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
    fs.rmSync(uploads, { recursive: true, force: true });
  }

  /** Starts a server on a fresh copy. Copies are made one at a time, because PostgreSQL allows no other user of the original meanwhile. */
  let copying = Promise.resolve();
  async function start(index) {
    const database = `${run}_${index}`;
    copying = copying.then(() => create(database, template));
    await copying;
    const port = 4100 + ((process.pid + index) % 800);
    const env = { ...base, DATABASE_URL: urlOf(database), PORT: String(port), HOST: "127.0.0.1", UPLOAD_DIR: path.join(uploads, String(index)) };
    let output = "";
    const server = spawn("node", ["dist/main.js"], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
    const collect = (chunk) => (output += chunk);
    server.stdout.on("data", collect);
    server.stderr.on("data", collect);
    const stop = async () => {
      server.kill();
      await new Promise((resolve) => (server.exitCode !== null || server.signalCode ? resolve() : server.once("exit", resolve)));
    };
    const api = `http://127.0.0.1:${port}/api/v1`;
    for (let tries = 0; !(await fetch(`${api}/health`).then((response) => response.ok, () => false)); tries++) {
      if (tries > 150 || server.exitCode !== null) {
        await stop();
        throw new Error(`The server did not start:\n${output}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    return { api, port, env: { ...env, API: api }, stop, errors: () => output.split("\n").filter((line) => line.includes("ERROR")) };
  }

  try {
    execFileSync("npx", ["nest", "build"], { cwd: root, stdio: "inherit" });
    await create(template);
    const env = { ...base, DATABASE_URL: urlOf(template) };
    execFileSync("npx", ["prisma", "migrate", "deploy"], { cwd: root, env, stdio: "pipe" });
    execFileSync("npx", ["tsx", "prisma/seed.ts"], { cwd: root, env, stdio: "pipe" });
  } catch (error) {
    await close();
    throw error;
  }
  return { start, close };
}

/** Runs one test file and returns whether it passed. Its report is printed in one piece. */
export const runFile = (file, cwd, env) =>
  new Promise((resolve) => {
    let report = "";
    const test = spawn("node", ["--test", "--test-reporter=spec", "--test-timeout=150000", file], { cwd, env });
    test.stdout.on("data", (chunk) => (report += chunk));
    test.stderr.on("data", (chunk) => (report += chunk));
    test.on("close", (code) => {
      console.log(`\n=== ${path.basename(file)}\n${report.trim()}`);
      resolve(code === 0);
    });
  });

/** Runs `job` for every item, at most `limit` at a time, and reports the result. */
export async function runAll(items, limit, job) {
  const queue = [...items.entries()];
  const failed = [];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const ok = await job(next[1], next[0]).catch((error) => (console.error(error.message), false));
      if (!ok) failed.push(next[1]);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  console.log(`\n${items.length - failed.length} of ${items.length} test files passed${failed.length ? `. Failed: ${failed.join(", ")}` : ""}`);
  return items.length > 0 && !failed.length;
}
