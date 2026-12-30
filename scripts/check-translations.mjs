// Lists interface text that has no Bangla translation. Run with: npm run check:translations
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const root = join(import.meta.dirname, "../src");
const keys = new Map();

function visit(path) {
  if (statSync(path).isDirectory()) return readdirSync(path).forEach((name) => visit(join(path, name)));
  if (!/\.tsx?$/.test(path) || path.includes("i18n/bn/")) return;
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const add = (node) => {
    if (node && ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse].forEach(add);
    if (node && ts.isStringLiteralLike(node)) keys.set(node.text, path.slice(root.length + 1));
  };
  const addPlural = (node) => {
    if (node && ts.isStringLiteralLike(node)) keys.set(`{0} ${node.text}`, path.slice(root.length + 1));
  };
  const walk = (node) => {
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(source);
      if (name === "t" || name === "translate") add(node.arguments[0]);
      if (name === "plural") addPlural(node.arguments[1]);
    }
    node.forEachChild(walk);
  };
  walk(source);
}

visit(root);

// Messages the server sends, which the web app translates by their English text.
const FAILURES = new Set(["conflict", "badRequest", "forbidden", "unauthorized"]);
const server = join(root, "../backend/src");
for (const path of readdirSync(server, { recursive: true }).filter((name) => name.endsWith(".ts") && !name.startsWith("generated"))) {
  const source = ts.createSourceFile(path, readFileSync(join(server, path), "utf8"), ts.ScriptTarget.Latest, true);
  const words = path.endsWith("words.ts");
  const add = (node) => {
    if (node && ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse].forEach(add);
    if (node && ts.isStringLiteralLike(node)) keys.set(node.text, `backend/src/${path}`);
  };
  const walk = (node) => {
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(source);
      if (FAILURES.has(name)) add(node.arguments[0]);
      if (name === "gone") add(node.arguments[0]);
      if (name === "body" && path.endsWith("error.filter.ts")) add(node.arguments[1]);
    }
    // Sentences written to the activity log.
    if (ts.isObjectLiteralExpression(node) && node.properties.some((item) => item.name?.getText(source) === "module")) {
      add(node.properties.find((item) => item.name?.getText(source) === "description")?.initializer);
    }
    if (ts.isNewExpression(node) && node.expression.getText(source) === "AppError") add(node.arguments[1]);
    if (ts.isPropertyAssignment(node) && /^\d{3}$/.test(node.name.getText(source))) add(node.initializer);
    node.forEachChild(walk);
  };
  if (!words) walk(source);
}
const translated = new Map();
const repeated = [];
for (const file of readdirSync(join(root, "i18n/bn"))) {
  const source = ts.createSourceFile(file, readFileSync(join(root, "i18n/bn", file), "utf8"), ts.ScriptTarget.Latest, true);
  source.forEachChild(function walk(node) {
    if (ts.isPropertyAssignment(node) && ts.isStringLiteralLike(node.initializer)) {
      if (translated.has(node.name.text)) repeated.push(node.name.text);
      translated.set(node.name.text, node.initializer.text);
    }
    node.forEachChild(walk);
  });
}

const slots = (text) => (text.match(/\{\d\}/g) ?? []).sort().join();
const missing = [...keys].filter(([key]) => !translated.has(key) && /[A-Za-z]{2}/.test(key));
const broken = [...translated].filter(([key, value]) => slots(key) !== slots(value));
missing.forEach(([key, file]) => console.log(`Missing  ${JSON.stringify(key)}  (${file})`));
broken.forEach(([key]) => console.log(`Placeholders differ  ${JSON.stringify(key)}`));
repeated.forEach((key) => console.log(`Translated twice  ${JSON.stringify(key)}`));
console.log(`${keys.size} texts, ${missing.length} missing, ${broken.length} with different placeholders, ${repeated.length} repeated`);
process.exitCode = missing.length || broken.length || repeated.length ? 1 : 0;
