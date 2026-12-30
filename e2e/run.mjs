// Drives the real app in a browser: production web build, API and PostgreSQL. Each file gets its own seeded database.
// Usage: npm run build && npm run test:e2e, or npm run test:e2e -- money
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createStack, runAll, runFile } from "../backend/test/stack.mjs";

const root = path.resolve(import.meta.dirname, "..");
if (!fs.existsSync(path.join(root, ".next/BUILD_ID"))) throw new Error("Run `npm run build` first.");
const wanted = process.argv.slice(2);
const files = fs.readdirSync(import.meta.dirname).filter((name) => name.endsWith(".test.mjs") && (!wanted.length || wanted.some((word) => name.startsWith(word))));
const WEB = 5100 + (process.pid % 400);
const shots = path.join(root, "e2e/output");
fs.mkdirSync(shots, { recursive: true });

/** One web server for all files. A small gateway sends each file's /api calls to its own API, as the rewrite in next.config.ts does. */
const gateway = (port, api) =>
  new Promise((resolve) => {
    const server = http.createServer((request, response) => {
      const target = request.url.startsWith("/api/") ? api : WEB;
      const upstream = http.request({ host: "127.0.0.1", port: target, path: request.url, method: request.method, headers: request.headers }, (answer) => {
        response.writeHead(answer.statusCode, answer.headers);
        answer.pipe(response);
      });
      upstream.on("error", () => response.writeHead(502).end());
      request.pipe(upstream);
    });
    server.listen(port, "127.0.0.1", () => resolve(server));
  });

const stack = await createStack();
const web = spawn("node", ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(WEB)], { cwd: root, stdio: "ignore" });
let passed = false;
try {
  for (let tries = 0; !(await fetch(`http://127.0.0.1:${WEB}/login`).then((response) => response.ok, () => false)); tries++) {
    if (tries > 100) throw new Error("The web server did not start.");
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  passed = await runAll(files, 3, async (file, index) => {
    const api = await stack.start(index);
    const port = WEB + 500 + index;
    const front = await gateway(port, api.port);
    try {
      const ok = await runFile(path.join("e2e", file), root, { ...api.env, NODE_ENV: "production", APP: `http://127.0.0.1:${port}`, SHOTS: shots });
      const errors = api.errors();
      if (errors.length) console.log(`Server errors in ${file}:\n${errors.join("\n")}`);
      return ok && !errors.length;
    } finally {
      front.closeAllConnections();
      front.close();
      await api.stop();
    }
  });
} finally {
  web.kill();
  await stack.close();
}
process.exit(passed ? 0 : 1);
