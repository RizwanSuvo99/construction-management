// Creates backend/.env from the example with random secrets. An existing file is never touched.
import { randomBytes } from "node:crypto";
import fs from "node:fs";

const root = new URL("../", import.meta.url);
const target = new URL(".env", root);
if (fs.existsSync(target)) {
  console.log("backend/.env already exists, so nothing was changed.");
  process.exit(0);
}
const database = randomBytes(18).toString("base64url");
const password = `Nirman-${randomBytes(6).toString("base64url")}`;
const text = fs
  .readFileSync(new URL(".env.example", root), "utf8")
  .replace("POSTGRES_PASSWORD=change-me", `POSTGRES_PASSWORD=${database}`)
  .replace("nirman:change-me@", `nirman:${database}@`)
  .replace("JWT_SECRET=change-me", `JWT_SECRET=${randomBytes(48).toString("base64url")}`)
  .replace("SEED_PASSWORD=change-me", `SEED_PASSWORD=${password}`);
fs.writeFileSync(target, text, { mode: 0o600 });
console.log("Created backend/.env. The sample sign-in password is the SEED_PASSWORD line in that file.");
