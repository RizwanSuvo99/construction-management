// Runs every test file at the same time, each against its own server and its own copy of a seeded database.
// The development database is never touched. Usage: npm test, or npm test -- money stock
import "dotenv/config";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const { Client } = createRequire(import.meta.resolve("@prisma/adapter-pg"))("pg");
const root = path.resolve(import.meta.dirname, "..");
const wanted = process.argv.slice(2);
const files = fs.readdirSync(import.meta.dirname).filter((name) => name.endsWith(".test.mjs") && (!wanted.length || wanted.some((word) => name.startsWith(word))));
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

async function runFile(file, index) {
  const database = `${run}_${index}`;
  const port = 4100 + ((process.pid + index) % 800);
  const env = { ...base, DATABASE_URL: urlOf(database), PORT: String(port), HOST: "127.0.0.1", UPLOAD_DIR: path.join(uploads, String(index)) };
  let output = "";
  const server = spawn("node", ["dist/main.js"], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
  const collect = (chunk) => (output += chunk);
  server.stdout.on("data", collect);
  server.stderr.on("data", collect);
  try {
    const api = `http://127.0.0.1:${port}/api/v1`;
    for (let tries = 0; ; tries++) {
      if (await fetch(`${api}/health`).then((response) => response.ok, () => false)) break;
      if (tries > 150 || server.exitCode !== null) throw new Error(`The server for ${file} did not start:\n${output}`);
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    const code = await new Promise((resolve) => {
      let report = "";
      const test = spawn("node", ["--test", "--test-reporter=spec", "--test-timeout=60000", path.join("test", file)], { cwd: root, env: { ...env, API: api } });
      test.stdout.on("data", (chunk) => (report += chunk));
      test.stderr.on("data", (chunk) => (report += chunk));
      test.on("close", (exit) => {
        console.log(`\n=== ${file}\n${report.trim()}`);
        resolve(exit);
      });
    });
    const errors = output.split("\n").filter((line) => line.includes("ERROR"));
    if (errors.length) console.log(`Server errors in ${file}:\n${errors.join("\n")}`);
    return code === 0 && !errors.length;
  } finally {
    server.kill();
    await new Promise((resolve) => (server.exitCode !== null || server.signalCode ? resolve() : server.once("exit", resolve)));
  }
}

let passed;
try {
  execFileSync("npx", ["nest", "build"], { cwd: root, stdio: "inherit" });
  const template = `${run}_template`;
  await create(template);
  const env = { ...base, DATABASE_URL: urlOf(template) };
  execFileSync("npx", ["prisma", "migrate", "deploy"], { cwd: root, env, stdio: "pipe" });
  execFileSync("npx", ["tsx", "prisma/seed.ts"], { cwd: root, env, stdio: "pipe" });
  for (const index of files.keys()) await create(`${run}_${index}`, template);
  const queue = [...files.entries()];
  const results = [];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) results.push([next[1], await runFile(next[1], next[0]).catch((error) => (console.error(error.message), false))]);
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  passed = results.length > 0 && results.every(([, ok]) => ok);
  console.log(`\n${results.filter(([, ok]) => ok).length} of ${results.length} test files passed${passed ? "" : `. Failed: ${results.filter(([, ok]) => !ok).map(([file]) => file).join(", ")}`}`);
} finally {
  for (const name of made) await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.end();
  fs.rmSync(uploads, { recursive: true, force: true });
}
process.exit(passed ? 0 : 1);
