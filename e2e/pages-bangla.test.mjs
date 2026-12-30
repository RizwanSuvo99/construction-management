import test from "node:test";
import { APP, as, shot } from "./helpers.mjs";
import { sweep } from "./sweep.mjs";

test("Bangla, dark and phone layouts", async () => {
  const phone = { width: 390, height: 844 };
  const [desktop] = await Promise.all([sweep("admin", { language: "bn", theme: "dark" }), sweep("admin", { language: "bn", viewport: phone }), sweep("supervisor", { viewport: phone, theme: "dark" })]);
  console.log("Latin text in Bangla headings, labels and buttons:", [...desktop.english].join(" | "));
  const { page } = await as("admin", { language: "bn", theme: "dark" });
  await page.goto(`${APP}/`);
  await page.locator("section").first().waitFor();
  await page.waitForTimeout(900);
  await shot(page, "dashboard-bn-dark");
  const small = await as("admin", { language: "bn", viewport: phone });
  await small.page.goto(`${APP}/`);
  await small.page.locator("section").first().waitFor();
  await small.page.waitForTimeout(900);
  await shot(small.page, "dashboard-bn-phone");
  await small.context.clearCookies();
  await small.page.goto(`${APP}/login`);
  await small.page.locator("input[name=password]").waitFor();
  await shot(small.page, "login-bn-phone");
});
