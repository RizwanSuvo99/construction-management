import assert from "node:assert/strict";
import test from "node:test";
import { agree, APP, as, attach, contentOf, fill, none, open, PDF, pick, PNG, record, rowMenu, settled, sheet, shot, toast } from "./helpers.mjs";

const { page, problems, api } = await as("admin");
const main = page.locator("main#content");
const save = (name) => sheet(page).getByRole("button", { name, exact: true }).last().click();
const visible = (text) => main.getByText(text).locator("visible=true").first().waitFor();
const deleteRow = async (name) => {
  await rowMenu(page, name, "Delete");
  await page.getByRole("alertdialog").getByRole("button").last().click();
};

test("suppliers", async () => {
  await open(page, "/suppliers");
  await main.getByRole("button", { name: /Add supplier/ }).click();
  await save("Add supplier");
  await sheet(page).getByRole("alert").first().waitFor();
  const fields = sheet(page);
  await fields.locator("[name=company]").fill("Titas Traders");
  await fields.locator("[name=contact], [name=contactPerson]").first().fill("Selina Begum");
  await fields.locator("[name=phone]").fill("01811-123456");
  await fields.locator("[name=businessType]").fill("Sand");
  await fields.locator("[name=address]").fill("Cumilla");
  await save("Add supplier");
  await toast(page, /Supplier/);
  await visible("Titas Traders");
  await rowMenu(page, "Titas Traders", "Edit");
  await sheet(page).locator("[name=company]").fill("Titas Traders Ltd");
  await save("Save supplier");
  await visible("Titas Traders Ltd");
  await deleteRow("Titas Traders Ltd");
  await toast(page, /deleted/i);
  assert.equal((await api("/suppliers?search=Titas")).length, 0);
});

test("materials, stock use and its limit", async () => {
  await open(page, "/materials");
  await main.getByRole("button", { name: /Add material/ }).click();
  await sheet(page).locator("[name=name]").fill("Test Paint");
  for (const label of ["Unit", "Category", "Expense category", "Material category"]) if (await sheet(page).getByRole("combobox", { name: label, exact: true }).count()) await pick(sheet(page), label, /./);
  await sheet(page).locator("[name=reorderLevel]").fill("2.5");
  await save("Add material");
  await toast(page, /Material/);
  const [material] = await api("/materials?search=Test%20Paint");
  assert.equal(material.reorderLevel, 2.5);
  const { inventory } = await api("/workspace?only=inventory");
  const { projectId } = inventory[0];

  const move = async (direction, quantity) => {
    await open(page, "/materials/stock");
    await main.getByRole("button", { name: /Adjust stock/ }).first().click();
    const form = sheet(page);
    const { projects } = await api("/workspace?only=projects");
    await pick(form, "Project", projects.find((row) => row.id === projectId).name);
    await pick(form, "Material", "Test Paint");
    await pick(form, "Change", direction);
    await fill(form, { Quantity: quantity });
    await save("Save adjustment").catch(() => form.locator("button[type=submit]").click());
  };
  await move("Add to stock", "4.5");
  await toast(page, "Stock adjusted");
  await move("Remove from stock", "4.501");
  await toast(page, /Only 4.5 .* is in stock/);
  await page.keyboard.press("Escape");
  assert.equal((await api("/stock/movements?search=Test%20Paint")).length, 1);
  await open(page, "/materials/movements");
  await visible("Test Paint");
});

test("employees, attendance and wages", async () => {
  await open(page, "/workforce");
  await main.getByRole("button", { name: /Add employee/ }).click();
  const form = sheet(page);
  await form.locator("[name=name]").fill("Rahim Sheikh");
  await form.locator("[name=phone]").fill("01911-111222");
  for (const label of ["Designation", "Wage type", "Paid by", "Pay type"]) if (await form.getByRole("combobox", { name: label, exact: true }).count()) await pick(form, label, label === "Designation" ? "Mason" : /[Dd]a/);
  await pick(form, "Assigned project", /Vatara/).catch(() => pick(form, "Assigned project(optional)", /Vatara/));
  await form.locator("[name=wage]").fill("950");
  await attach(form, { name: "face.png", mimeType: "image/png", buffer: PNG });
  await save("Add employee");
  await toast(page, /Employee/);
  const [person] = await api("/employees?search=Rahim%20Sheikh");
  assert.ok(person.photo.url);

  await open(page, "/workforce/attendance");
  await pick(main, "Project", /Vatara/);
  const group = main.getByRole("radiogroup", { name: "Attendance for Rahim Sheikh" });
  await group.getByRole("radio", { name: "Half day" }).click();
  await group.locator("[aria-checked=true]", { hasText: "Half day" }).waitFor();
  await main.getByRole("button", { name: "Mark the rest present" }).click();
  await toast(page, "Everyone unmarked is now present");
  await page.reload();
  await settled(page);
  await pick(main, "Project", /Vatara/);
  await group.locator("[aria-checked=true]", { hasText: "Half day" }).waitFor();

  await record(page, "Record wages");
  await pick(sheet(page), "Person", /Rahim Sheikh/);
  assert.equal(await sheet(page).getByLabel("Days worked").inputValue(), "0.5");
  await fill(sheet(page), { "Days worked": "3", "Paid now": "1000" });
  await save("Record wages");
  await toast(page, "Wages recorded");
  const [bill] = await api("/expenses?search=Rahim%20Sheikh");
  assert.equal(bill.amount, 2850);
  await open(page, `/workforce/${person.id}`);
  await visible("Rahim Sheikh");
  await main.locator("img[src*='/api/v1/files/']").first().waitFor();
  await open(page, "/workforce");
  await deleteRow("Rahim Sheikh");
  await toast(page, "has wage records");
});

test("documents are uploaded, previewed, downloaded, edited and deleted", async () => {
  await open(page, "/documents");
  await main.getByRole("button", { name: "Upload document" }).click();
  const form = sheet(page);
  await form.locator("input[type=file]").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await toast(page, "is not a supported file type");
  // A file that only claims to be a PDF is refused by the server.
  await form.locator("input[type=file]").setInputFiles({ name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("<script>alert(1)</script>") });
  await toast(page, /fake\.pdf: /);
  await attach(form, { name: "deed.pdf", mimeType: "application/pdf", buffer: PDF });
  await fill(form, { Title: "Test deed" });
  await pick(form, "Document category", "Land Deed");
  await pick(form, "Project", /Vatara/);
  await save("Upload document");
  await toast(page, "Document uploaded");
  await main.getByPlaceholder(/Search/).fill("Test deed");
  await rowMenu(page, "Test deed", "Preview");
  await page.getByRole("dialog").locator("iframe").waitFor();
  await page.waitForTimeout(800);
  await shot(page, "pdf-preview");
  await page.keyboard.press("Escape");
  const [download] = await Promise.all([page.waitForEvent("download"), rowMenu(page, "Test deed", "Download")]);
  assert.deepEqual(await contentOf(download), PDF);
  await rowMenu(page, "Test deed", "Edit");
  await fill(sheet(page), { Title: "Test deed, signed" });
  await save("Save document");
  await toast(page, "Document saved");
  await deleteRow("Test deed, signed");
  await toast(page, /deleted/i);
  assert.equal((await api("/documents?search=Test%20deed")).length, 0);
});

test("site progress with photos moves the stage", async () => {
  await open(page, "/projects/prj-vatara/progress");
  await main.getByRole("button", { name: /Add progress update|Add update/ }).first().click();
  const form = sheet(page);
  const stage = (await form.getByRole("combobox", { name: "Stage" }).innerText()).trim();
  await fill(form, { "Stage now complete": "77", "What was done": "Test pour finished" });
  await attach(form, [{ name: "a.png", mimeType: "image/png", buffer: PNG }, { name: "b.png", mimeType: "image/png", buffer: PNG }]);
  await save("Add update");
  await toast(page, "Progress recorded");
  await visible("Test pour finished");
  await page.waitForFunction(() => [...document.querySelectorAll("main img[src*='/api/v1/files/']")].filter((image) => image.complete && image.naturalWidth).length >= 2);
  const { stages } = await api("/workspace?only=stages");
  assert.equal(stages.find((row) => row.projectId === "prj-vatara" && row.name === stage).percent, 77);
});

test("expense categories", async () => {
  await open(page, "/expenses/categories");
  await main.getByRole("button", { name: "Create category" }).click();
  await sheet(page).locator("[name=name]").fill("Test Safety Gear");
  await save("Create category");
  await toast(page, /[Cc]ategory/);
  const [category] = await api("/categories?search=Test%20Safety");
  assert.equal(category.active, true);
  await rowMenu(page, "Test Safety Gear", "Disable").catch(() => main.getByRole("switch", { name: /Test Safety Gear/ }).click());
  await page.waitForTimeout(700);
  assert.equal((await api("/categories?search=Test%20Safety"))[0].active, false);
  await deleteRow("Test Safety Gear");
  await toast(page, /deleted/i);
});

test("settings, company logo, lists and profile", async () => {
  await open(page, "/settings?section=company");
  await fill(main, { "Company name": "Test Builders" });
  await attach(main, { name: "logo.png", mimeType: "image/png", buffer: PNG });
  await main.getByRole("button", { name: "Save changes" }).click();
  await toast(page, "Company profile saved");
  await page.getByRole("link", { name: /Test Builders/ }).first().locator("img").waitFor();

  await open(page, "/settings?section=formats");
  await pick(main, "Decimals", "Two");
  await main.getByRole("button", { name: "Save changes" }).click();
  await toast(page, "Formats saved");
  await main.getByLabel("New unit").fill("Drum");
  await page.keyboard.press("Enter");
  await toast(page, "Units updated");
  const { settings } = await api("/workspace?only=activity");
  assert.ok(settings.units.includes("Drum") && settings.currency.decimals === 2);

  await open(page, "/settings?section=notifications");
  await main.getByLabel("Payments due within").fill("9");
  await page.keyboard.press("Enter");
  await toast(page, "Preferences saved");
  await open(page, "/settings?section=locations");
  await main.getByLabel("New upazila or thana").fill("Test Thana");
  await page.keyboard.press("Enter");
  await toast(page, "Locations updated");
  await open(page, "/settings?section=project-types");
  await main.getByLabel("New project type").fill("School");
  await page.keyboard.press("Enter");
  await toast(page, "Project types updated");

  await open(page, "/profile");
  await fill(main, { "Full name": "Anwarul Kabir Khan" });
  await attach(main, { name: "me.png", mimeType: "image/png", buffer: PNG });
  await main.getByRole("button", { name: "Save changes" }).first().click();
  await toast(page, "Profile saved");
  await page.getByRole("button", { name: "Account, Anwarul Kabir Khan" }).waitFor();
});

test("roles", async () => {
  await open(page, "/users/roles");
  await main.getByRole("button", { name: "Create role" }).click();
  await sheet(page).locator("[name=name]").fill("Test Auditor");
  await sheet(page).getByLabel("Export Reports & analytics").click();
  await save("Create role");
  await toast(page, "Role created");
  await main.getByRole("button", { name: /Test Auditor/ }).click();
  await main.getByRole("button", { name: "Edit permissions" }).click();
  await sheet(page).getByLabel("View Expenses").click();
  await save("Save role");
  await toast(page, "Role saved");
  const role = (await api("/roles")).find((row) => row.name === "Test Auditor");
  assert.deepEqual(role.permissions.map((row) => row.module).sort(), ["dashboard", "expenses", "reports"]);
  await main.getByRole("button", { name: "Delete", exact: true }).click();
  await agree(page, "Delete role");
  await toast(page, "Role deleted");
});

test("search, alerts and the activity log", async () => {
  await open(page, "/");
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").locator("input").fill("vatara");
  await page.getByRole("option", { name: /Vatara Heights/ }).first().click();
  await page.waitForURL(/\/projects\//);
  await page.getByRole("button", { name: /^Notifications, [1-9]/ }).click();
  await page.getByRole("button", { name: "Mark all read" }).click();
  await page.getByRole("button", { name: "Notifications, 0 unread" }).waitFor();
  await page.waitForTimeout(500);
  await page.reload();
  await page.getByRole("button", { name: "Notifications, 0 unread" }).waitFor();
  await open(page, "/activity");
  await visible("Test Auditor");
});

test("restoring the sample data", async () => {
  await open(page, "/settings?section=data");
  await main.getByRole("button", { name: "Restore sample data" }).click();
  await agree(page, "Restore sample data");
  await toast(page, "Sample data restored");
  await settled(page);
  assert.equal((await api("/expenses?search=Rahim%20Sheikh")).length, 0);
  await page.goto(`${APP}/`);
  await page.waitForTimeout(500);
  none(problems, /^409 /, /^400 POST .*files/);
});
