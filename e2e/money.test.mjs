import assert from "node:assert/strict";
import test from "node:test";
import { agree, APP, as, attach, contentOf, fill, none, open, PDF, pick, PNG, record, rowMenu, settled, sheet, shot, toast } from "./helpers.mjs";

const { page, context, problems, api } = await as("admin");
const main = page.locator("main#content");
let projectId;

test("a project is created with a free code and its first investment", async () => {
  await open(page, "/projects/new");
  await page.getByRole("button", { name: "Create project" }).click();
  await toast(page, "need attention");
  await fill(main, { "Project name": "Feni Test Tower" });
  await pick(main, "Project type", "Residential");
  await pick(main, "Division", "Chattogram");
  await pick(main, "District", "Cumilla");
  await pick(main, "Upazila or thana", /./);
  const code = main.getByLabel("Project code");
  await page.waitForFunction((input) => /^CUM-RES-\d{3}$/.test(input.value), await code.elementHandle());
  const taken = new Set((await api("/projects?pageSize=200")).map((row) => row.code));
  assert.ok(!taken.has(await code.inputValue()));
  await fill(main, { "Total land area": "7.125", "Estimated construction cost": "5000000.555", "Expected completion date": "2028-06-30" });
  await main.locator("[name=address]").fill("12 Station Road");
  await attach(main, { name: "cover.png", mimeType: "image/png", buffer: PNG });
  await attach(main, [{ name: "deed.pdf", mimeType: "application/pdf", buffer: PDF }], 0).catch(() => attach(main, [{ name: "deed.pdf", mimeType: "application/pdf", buffer: PDF }], 1));
  await main.getByLabel("Initial investment").fill("1000000");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByText("Use at most 2 decimals").waitFor();
  await fill(main, { "Estimated construction cost": "5000000" });
  await page.getByRole("button", { name: "Create project" }).click();
  await page.waitForURL(/\/projects\/(?!new)[^/]+$/);
  projectId = page.url().split("/").pop();
  const saved = await api(`/projects/${projectId}`);
  assert.equal(saved.land.area, 7.125);
  assert.equal(saved.land.documents.length, 1);
  assert.ok(saved.cover);
  assert.deepEqual((await api(`/investments?projectId=${projectId}`)).map((row) => row.amount), [1000000]);
  await page.reload();
  await settled(page);
  await page.getByRole("heading", { name: "Feni Test Tower" }).first().waitFor();
});

test("a part-paid bill with files is saved, counted and paid off", async () => {
  await record(page, "Add expense");
  const form = sheet(page);
  await pick(form, "Project", /Feni Test Tower/);
  await pick(form, "Stock material(optional)", /Cement/).catch(() => pick(form, "Stock material", /Cement/));
  await fill(form, { "Expense title": "Cement, first load", Quantity: "10.5", "Unit price": "100.55" });
  await pick(form, "Supplier", /./);
  await pick(form, "Payment status", "Part paid");
  await fill(form, { "Paid amount": "55.75" });
  await attach(form, { name: "voucher.pdf", mimeType: "application/pdf", buffer: PDF });
  await form.getByText("1,055.78").first().waitFor();
  await form.getByRole("button", { name: "Add expense" }).click();
  await toast(page, "Expense");
  const [bill] = await api(`/expenses?projectId=${projectId}`);
  assert.equal(bill.amount, 1055.78);

  await open(page, `/expenses/${bill.id}`);
  await page.locator("iframe").waitFor();
  const frame = await page.waitForResponse((response) => response.url().includes("/api/v1/files/"), { timeout: 3000 }).catch(() => null);
  if (frame) assert.equal(frame.status(), 200);
  await shot(page, "bill");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download" }).first().click()]);
  assert.equal(download.suggestedFilename(), "voucher.pdf");
  assert.deepEqual(await contentOf(download), PDF);

  await page.getByRole("button", { name: "Record payment" }).first().click();
  const payment = sheet(page);
  assert.equal(await payment.getByLabel("Payment amount").inputValue(), "1000.03");
  await payment.getByLabel("Payment amount").fill("1000.04");
  await payment.getByRole("button", { name: "Record payment" }).click();
  await toast(page, /more than the amount/i).catch(() => payment.getByText(/more than/i).first().waitFor());
  await payment.getByLabel("Payment amount").fill("1000.03");
  // Two quick clicks must not pay twice.
  await payment.getByRole("button", { name: "Record payment" }).dblclick();
  await toast(page, "Payment recorded");
  assert.deepEqual((await api(`/payments?expenseId=${bill.id}`)).map((row) => row.amount).sort((a, b) => a - b), [55.75, 1000.03]);
  await page.getByText("Paid", { exact: true }).first().waitFor();
});

test("the dashboard follows the database, its filters and changes made by others", async () => {
  await open(page, "/");
  const summary = page.getByRole("region", { name: "Summary" });
  const before = await api("/dashboard");
  await pick(page, "Period", "All time").catch(async () => pick(page, "This year", "All time"));
  await summary.getByText(`${before.period.bills} bills`).waitFor();
  assert.equal(await summary.locator("p").nth(1).textContent(), String(Object.values(before.projects).reduce((a, b) => a + b)));
  await shot(page, "dashboard");
  await pick(page, "Project", /Feni Test Tower/);
  await summary.getByText("1 bill", { exact: true }).waitFor();
  await page.getByText("Cement, first load, paid to").first().waitFor();
  await page.getByRole("button", { name: /Clear filters|Reset/ }).first().click();

  const colleague = await as("accountant");
  await open(colleague.page, "/expenses");
  await record(page, "Record investment");
  const form = sheet(page);
  await pick(form, "Project", /Feni Test Tower/);
  await fill(form, { "Investment source": "Second partner", Amount: "250000" });
  await pick(form, "Payment method", "Cheque");
  await form.getByRole("button", { name: "Record investment" }).click();
  await toast(page, "Investment recorded");
  await open(colleague.page, "/finance/investments");
  await colleague.page.getByText("Second partner").locator("visible=true").first().waitFor();
  none(colleague.problems);
});

test("editing and deleting ask first, and update stock and totals", async () => {
  await open(page, `/projects/${projectId}/expenses`);
  const [bill] = await api(`/expenses?projectId=${projectId}`);
  await rowMenu(page, bill.title, "Edit").catch(() => rowMenu(page, bill.number, "Edit"));
  const form = sheet(page);
  await form.getByLabel("Unit price").fill("50");
  await form.getByRole("button", { name: "Save expense" }).click();
  await form.getByText("The total is less than what has already been paid").waitFor();
  await form.getByLabel("Unit price").fill("200");
  await form.getByRole("button", { name: "Save expense" }).click();
  await toast(page, "Expense saved");
  assert.equal((await api(`/expenses/${bill.id}`)).amount, 2100);

  await open(page, `/expenses/${bill.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).first().click();
  await agree(page, /Delete/).catch(() => page.getByRole("alertdialog").getByRole("button").last().click());
  await page.waitForURL("**/expenses");
  assert.equal((await api(`/expenses?projectId=${projectId}`)).length, 0);
  assert.equal((await api(`/payments?projectId=${projectId}`)).length, 0);
});

test("lists search, filter, sort, page and export what they show", async () => {
  await open(page, "/expenses");
  const rows = main.locator("tbody tr");
  const total = (await api("/workspace?only=expenses")).expenses.length;
  await main.getByText(new RegExp(`of ${total}$`)).waitFor();
  const first = await rows.first().innerText();
  await main.getByRole("button", { name: "Next page" }).click();
  assert.notEqual(await rows.first().innerText(), first);
  await main.getByLabel("Rows").selectOption("50");
  assert.ok((await rows.count()) > 20);
  await main.getByRole("button", { name: "Amount" }).first().click();
  await main.locator("th[aria-sort]").waitFor();
  const amounts = async () => (await rows.evaluateAll((items) => items.map((row) => row.innerText.match(/৳([\d,]+)/)?.[1].replaceAll(",", "") ?? "0"))).map(Number);
  const list = await amounts();
  assert.ok(list.every((value, index) => !index || value >= list[index - 1]) || list.every((value, index) => !index || value <= list[index - 1]), String(list));
  await main.getByPlaceholder(/Search/).first().fill("rod");
  await page.waitForFunction(([selector, before]) => document.querySelectorAll(selector).length < before, ["main tbody tr", 50]);
  const shown = Number((await main.getByText(/of \d+$/).first().textContent().catch(() => "0")).match(/of (\d+)/)?.[1] ?? (await rows.count()));
  const [download] = await Promise.all([page.waitForEvent("download"), main.getByRole("button", { name: /Export|CSV/ }).first().click()]);
  const lines = (await contentOf(download)).toString("utf8").trim().split("\n");
  assert.ok(lines.length - 1 >= shown && lines.length - 1 <= shown + 1, `${lines.length} lines for ${shown} rows`);
});

test("an archived project leaves the lists and can come back", async () => {
  await open(page, `/projects/${projectId}`);
  await page.getByRole("button", { name: /Archive/ }).first().click();
  await page.getByRole("alertdialog").getByRole("button").last().click();
  await toast(page, /archived/i);
  assert.equal((await api(`/projects/${projectId}`)).archived, true);
  await page.getByRole("button", { name: /Restore/ }).first().click();
  const dialog = page.getByRole("alertdialog");
  if (await dialog.isVisible().catch(() => false)) await dialog.getByRole("button").last().click();
  await toast(page, /restored/i);
  assert.equal((await api(`/projects/${projectId}`)).archived, false);
  none(problems, /^409 POST/);
  await context.close();
});
void APP;
