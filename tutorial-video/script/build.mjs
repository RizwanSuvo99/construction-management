// Builds the review documents from inventory.mjs and chapters.mjs, and checks them. Run: node build.mjs
import fs from "node:fs";
import { inventory, skipped } from "./inventory.mjs";
import { chapters } from "./chapters.mjs";

const root = new URL("../", import.meta.url), bnDir = new URL("../../src/i18n/bn/", import.meta.url);
const dict = {};
for (const file of fs.readdirSync(bnDir)) {
  const text = fs.readFileSync(new URL(file, bnDir), "utf8");
  for (const m of text.matchAll(/^\s*(?:"((?:[^"\\]|\\.)*)"|([A-Za-z]\w*)):\s*"((?:[^"\\]|\\.)*)"/gm)) dict[JSON.parse(`"${m[1] ?? m[2]}"`)] = JSON.parse(`"${m[3]}"`);
}
const problems = [];
const label = (key) => dict[key] ?? (problems.push(`No Bangla label for "${key}"`), key);
const doc = (text) => text.replace(/\[\[(.+?)\]\]/g, (_, key) => `**${label(key)}** (${key})`);
const said = (text) => text.replace(/\{.+?\} ?/g, "").replace(/\[\[(.+?)\]\]/g, (_, key) => `“${label(key)}”`);
// ElevenLabs text: {tag} becomes [tag], and Latin words are spelled as they sound.
const SOUNDS = { "Nirman Ledger": "নির্মাণ লেজার", CSV: "সি এস ভি", English: "ইংলিশ", Enter: "এন্টার" };
const spoken = (text) => {
  let line = text.replace(/\[\[(.+?)\]\]/g, (_, key) => `"${label(key).replace(/[()]/g, "")}"`).replace(/\{(.+?)\}/g, "[$1]");
  for (const [word, sound] of Object.entries(SOUNDS)) line = line.replaceAll(word, sound);
  const latin = line.replace(/\[.+?\]/g, "").match(/[A-Za-z]+/);
  if (latin) problems.push(`"${latin[0]}" needs a spelling in SOUNDS`);
  return line;
};
const bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
// About 130 spoken words a minute, plus time to watch the action. The real audio sets the final length.
const seconds = (text) => Math.ceil(said(text).split(/\s+/).length / 2.17 + 2);

const items = Object.values(inventory).flat();
const ids = new Set(items.map((row) => row[0]));
if (ids.size !== items.length) problems.push("Duplicate inventory id");
const where = {};
let total = 0;
const lengths = chapters.map((chapter, c) => {
  const length = chapter.scenes.reduce((sum, scene, s) => {
    for (const id of scene[4]) {
      if (ids.has(id)) (where[id] ??= []).push(`${c + 1}.${s + 1}`);
      else problems.push(`Unknown id ${id} in scene ${c + 1}.${s + 1}`);
    }
    return sum + seconds(scene[1]);
  }, 0);
  if (length < 60 || length > 180) problems.push(`Chapter ${c + 1} is ${length} s, outside 1 to 3 minutes`);
  total += length;
  return length;
});
for (const [id, name] of items) if (!where[id] && !skipped[id]) problems.push(`${id} (${name}) is in no scene`);

const notes = fs.readFileSync(new URL("findings.md", import.meta.url), "utf8");
const cell = (text) => doc(text).replaceAll("|", "\\|");
let out = `# Feature inventory: Nirman Ledger\n\n${items.length} items. Checked in the running app, in Bangla, as each role. Labels are shown as they appear on screen, with the English version in brackets.\n\nRoles: **A** Super Admin, **M** Project Manager, **C** Accountant, **S** Site Supervisor, **V** Viewer.\n\n${notes}\n`;
for (const [group, rows] of Object.entries(inventory)) out += `\n## ${group}\n\n| ID | Option | Where | What it does | How to use it | Who | What happens after |\n| --- | --- | --- | --- | --- | --- | --- |\n${rows.map((row) => `| ${row.map(cell).join(" | ")} |`).join("\n")}\n`;
fs.writeFileSync(new URL("FEATURE_INVENTORY.md", root), out);

out = `# Storyboard\n\n${chapters.length} chapters, ${chapters.reduce((n, c) => n + c.scenes.length, 0)} scenes, about ${Math.round(total / 60)} minutes. Durations are estimates; the recorded voice sets the final timing.\n\n| # | Chapter | For | Length |\n| --- | --- | --- | --- |\n${chapters.map((c, i) => `| ${i + 1} | ${c.title} | ${c.who} | ${clock(lengths[i])} |`).join("\n")}\n`;
let script = `# ভয়েসওভার স্ক্রিপ্ট\n\nনিজের কণ্ঠে রেকর্ড করতে চাইলে এই ফাইলটি পড়ুন। প্রতিটি দৃশ্যের নম্বর আলাদা রাখুন।\n`;
let part = "";
chapters.forEach((chapter, c) => {
  if (chapter.part !== part) { part = chapter.part; out += `\n# ${part}\n`; script += `\n# ${part}\n`; }
  out += `\n## ${c + 1}. ${chapter.title} (${clock(lengths[c])})\n\nFor: ${chapter.who}\n\nTitle card, “এই অধ্যায়ে শিখবেন”: ${chapter.learn.join("; ")}.\n\n| Scene | Screen | Narration | On-screen text | Animation | Sec |\n| --- | --- | --- | --- | --- | --- |\n`;
  script += `\n## অধ্যায় ${bn(c + 1)}: ${chapter.title}\n`;
  chapter.scenes.forEach(([screen, words, caption, motion], s) => {
    out += `| ${c + 1}.${s + 1} | ${screen} | ${said(words)} | ${caption} | ${doc(motion)} | ${seconds(words)} |\n`;
    script += `\n**${bn(c + 1)}.${bn(s + 1)}** ${said(words)}\n`;
  });
});
fs.writeFileSync(new URL("STORYBOARD.md", root), out);
fs.writeFileSync(new URL("VOICEOVER_SCRIPT.md", root), script);

// Text to paste into a voice generator: one file per chapter, a blank line between scenes.
const voice = new URL("voice-text/", root);
fs.mkdirSync(voice, { recursive: true });
chapters.forEach((chapter, c) => fs.writeFileSync(new URL(`chapter-${String(c + 1).padStart(2, "0")}.txt`, voice), chapter.scenes.map((scene) => spoken(scene[1])).join("\n\n") + "\n"));

out = `# Coverage\n\n${items.length - Object.keys(skipped).length} of ${items.length} inventory items are in the video.\n\n| ID | Option | Scenes |\n| --- | --- | --- |\n${items.map(([id, name]) => `| ${id} | ${cell(name)} | ${where[id]?.join(", ") ?? `Skipped: ${skipped[id]}`} |`).join("\n")}\n`;
fs.writeFileSync(new URL("COVERAGE.md", root), out);

console.log(`${items.length} items, ${chapters.length} chapters, ${Math.round(total / 60)} min; chapters ${Math.min(...lengths)} to ${Math.max(...lengths)} s`);
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log("All checks passed");
