// Runs every test file at the same time, each against its own server and its own copy of a seeded database.
// Usage: npm test, or npm test -- money access
import fs from "node:fs";
import path from "node:path";
import { createStack, runAll, runFile } from "./stack.mjs";

const wanted = process.argv.slice(2);
const files = fs.readdirSync(import.meta.dirname).filter((name) => name.endsWith(".test.mjs") && (!wanted.length || wanted.some((word) => name.startsWith(word))));
const stack = await createStack();
let passed = false;
try {
  passed = await runAll(files, 4, async (file, index) => {
    const server = await stack.start(index);
    try {
      const ok = await runFile(path.join("test", file), path.resolve(import.meta.dirname, ".."), server.env);
      const errors = server.errors();
      if (errors.length) console.log(`Server errors in ${file}:\n${errors.join("\n")}`);
      return ok && !errors.length;
    } finally {
      await server.stop();
    }
  });
} finally {
  await stack.close();
}
process.exit(passed ? 0 : 1);
