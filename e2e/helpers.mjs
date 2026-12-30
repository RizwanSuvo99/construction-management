import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, afterEach } from "node:test";
import { chromium } from "playwright";

export const { APP, SHOTS } = process.env;
export const PASSWORD = "Test-password-1";
export const EMAIL = Object.fromEntries(Object.entries({ admin: "anwarul", manager: "mahbub", accountant: "shirin", supervisor: "razzak", viewer: "tahmina" }).map(([role, name]) => [role, `${name}@nirmanledger.example`]));

// The installed Chrome is enough; Playwright's own browser is used when there is none.
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
after(() => browser.close());

let current;
afterEach(async (outcome) => {
  if (outcome.passed === false || outcome.error) await current?.screenshot({ path: path.join(SHOTS, `failed-${outcome.name.replace(/\W+/g, "-").slice(0, 50)}.png`) }).catch(() => {});
});

/** A separate browser profile. Anything the page complains about ends up in `problems`. */
export async function visitor({ language = "en", theme = "light", viewport = { width: 1440, height: 900 }, storageState } = {}) {
  const context = await browser.newContext({ viewport, storageState, timezoneId: "Asia/Dhaka", acceptDownloads: true });
  await context.addInitScript(([lang, look]) => {
    if (window !== window.top) return;
    localStorage.setItem("nirman-ledger:language", lang);
    localStorage.setItem("nirman-ledger:theme", look);
  }, [language, theme]);
  const page = await context.newPage();
  current = page;
  page.setDefaultTimeout(10_000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(`${page.url()}: ${error.message}`));
  page.on("console", (message) => message.type() === "error" && !/Failed to load resource/.test(message.text()) && problems.push(`${page.url()}: ${message.text()}`));
  page.on("response", (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.request().method()} ${new URL(response.url()).pathname}`));
  return { context, page, problems };
}

export async function signIn(page, email, password = PASSWORD) {
  await page.goto(`${APP}/login`);
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.locator("button[type=submit]").click();
}

/** Signed in as a sample user, without going through the form. */
export async function as(role, options = {}) {
  const guest = await visitor(options);
  const response = await guest.context.request.post(`${APP}/api/v1/auth/login`, { data: { email: EMAIL[role] ?? role, password: PASSWORD } });
  assert.equal(response.status(), 200, await response.text());
  return { ...guest, api: async (at) => (await (await guest.context.request.get(`${APP}/api/v1${at}`)).json()).data };
}

export const settled = async (page) => {
  await page.locator("main#content h1").first().waitFor();
  await page.locator("[aria-busy=true]").first().waitFor({ state: "detached" }).catch(() => {});
};
export async function open(page, at) {
  await page.goto(APP + at);
  await settled(page);
}

/** A field label, with or without its "(optional)". */
const named = (label) => new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(: .*)?( ?\\(optional\\))?$`);
/** Picks from one of the app's searchable drop-downs. */
export async function pick(scope, label, option) {
  const page = scope.page?.() ?? scope;
  await scope.getByRole("combobox", { name: named(label) }).click();
  await page.getByRole("option", { name: option }).first().click();
}
export const fill = async (scope, values) => {
  for (const [label, value] of Object.entries(values)) await scope.getByLabel(named(label)).fill(value);
};
export const toast = (page, text) => page.locator("[data-sonner-toast]", { hasText: text }).first().waitFor();
/** The side sheet that is open. */
export const sheet = (page) => page.getByRole("dialog");
export const rowMenu = async (page, name, action) => {
  await page.getByRole("button", { name: `Actions for ${name}`, exact: true }).locator("visible=true").first().click();
  await page.getByRole("menuitem", { name: action, exact: true }).click();
};
export const agree = (page, label) => page.getByRole("alertdialog").getByRole("button", { name: label, exact: true }).click();
export const record = async (page, name) => {
  await page.getByRole("button", { name: "Record", exact: true }).locator("visible=true").first().click();
  await page.getByRole("menuitem", { name, exact: true }).click();
  await sheet(page).waitFor();
};
export const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

export const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC", "base64");
export const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
export const attach = async (scope, files, index = 0) => {
  await scope.locator("input[type=file]").nth(index).setInputFiles(files);
  for (const file of [files].flat()) await scope.getByRole("button", { name: `Remove ${file.name}` }).waitFor();
};
export const contentOf = async (download) => fs.readFileSync(await download.path());
export const none = (problems, ...expected) => assert.deepEqual(problems.filter((line) => !expected.some((pattern) => pattern.test(line))), []);
