import assert from "node:assert/strict";
import { APP, as, none } from "./helpers.mjs";

const { api } = await as("admin");
const { expenses, suppliers, employees, materials } = await api("/workspace?only=expenses,suppliers,employees,materials");
const PROJECT = "/projects/prj-cumilla";
export const PAGES = [
  "/", "/projects", "/projects/new", PROJECT, ...["edit", "expenses", "budget", "payments", "materials", "suppliers", "workforce", "progress", "documents", "activity"].map((tab) => `${PROJECT}/${tab}`),
  "/expenses", `/expenses/${expenses[0].id}`, "/expenses/categories", `/expenses/categories/${expenses[0].categoryId}`,
  "/finance", "/finance/investments", "/finance/payments", "/finance/ledger",
  "/materials", `/materials/${materials[0].id}`, "/materials/stock", "/materials/purchases", "/materials/movements",
  "/suppliers", `/suppliers/${suppliers[0].id}`, "/workforce", `/workforce/${employees[0].id}`, "/workforce/attendance", "/workforce/wages",
  "/documents", "/reports", "/users", "/users/roles", "/notifications", "/activity", "/profile",
  ...["company", "appearance", "formats", "categories", "project-types", "locations", "notifications", "profile", "data"].map((section) => `/settings?section=${section}`),
];

/** Opens every page by its address. A page is fine when it shows its content or says why it cannot, fits the screen and reports no problem. */
export async function sweep(role, options, part = 0, parts = 1) {
  const { page, context, problems } = await as(role, options);
  await page.goto(`${APP}/reports`);
  await page.locator("main#content").waitFor();
  const reports = await page.locator("main a[href^='/reports/']").evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")))]);
  const allowed = [];
  const english = new Set();
  for (const at of [...PAGES, ...reports].filter((_, index) => index % parts === part)) {
    // Typing the address is checked once, for the Super Admin; following links inside the app is much quicker.
    if (role === "admin" && !options) await page.goto(APP + at);
    else {
      await page.evaluate((path) => window.next.router.push(path), at);
      await page.waitForURL(APP + at);
      await page.waitForTimeout(120);
    }
    const main = page.locator("main#content");
    await main.waitFor();
    await page.waitForFunction(() => !document.querySelector("[aria-busy=true]") && (document.querySelector("main#content")?.innerText.trim().length ?? 0) > 10);
    const refused = await main.getByText(/role cannot open|^This .+ is not available$/).count();
    if (!refused && (await main.locator("h1").count())) allowed.push(at);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(wide <= 1, `${at} is ${wide}px wider than the screen`);
    const broken = await page.evaluate(() => [...document.images].filter((image) => image.complete && !image.naturalWidth).map((image) => image.src));
    assert.deepEqual(broken, [], at);
    if (options?.language === "bn") {
      const texts = await main.evaluate((node) => [...node.querySelectorAll("h1,h2,th,label,button,legend,dt,[role=status]")].flatMap((item) => [...item.childNodes].filter((child) => child.nodeType === 3).map((child) => child.textContent.trim())).filter((text) => /[A-Za-z]{3}/.test(text)));
      texts.forEach((text) => english.add(text));
    }
  }
  none(problems);
  await context.close();
  return { allowed, reports, english };
}
