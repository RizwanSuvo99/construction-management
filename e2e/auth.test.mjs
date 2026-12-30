import assert from "node:assert/strict";
import test from "node:test";
import { APP, as, EMAIL, fill, none, open, PASSWORD, pick, record, rowMenu, settled, sheet, shot, signIn, toast, visitor } from "./helpers.mjs";

const at = (page) => new URL(page.url()).pathname;

test("signing in, staying signed in and signing out", async () => {
  const { page, context, problems } = await visitor();
  await page.goto(`${APP}/finance/ledger`);
  await page.waitForURL("**/login?next=*");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("Enter your password").waitFor();
  await shot(page, "login");
  await fill(page, { Email: EMAIL.admin, Password: "wrong-password" });
  await page.keyboard.press("Enter");
  await page.getByText("The email or password is not right.").waitFor();
  assert.equal(await page.getByLabel("Password").inputValue(), "");
  await fill(page, { Password: PASSWORD });
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/finance/ledger");
  await settled(page);

  // An expired access cookie is renewed without the user noticing, once for all requests.
  problems.length = 0;
  await context.clearCookies({ name: "nl_access" });
  await open(page, "/expenses");
  assert.equal(at(page), "/expenses");
  none(problems, /^401 GET .*workspace/);

  const second = await context.newPage();
  await open(second, "/projects");
  await page.getByRole("button", { name: /^Account/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL("**/login**");
  await page.goBack().catch(() => {});
  await page.goto(`${APP}/projects`);
  await page.waitForURL("**/login**");
  // The other tab finds out at its next request.
  await second.reload();
  await second.waitForURL("**/login**");
  none(problems, /^401 /);
});

test("a crafted address cannot send someone elsewhere after signing in", async () => {
  for (const next of ["https://example.com/", "//example.com", "/\\example.com", "/.//example.com", "/x/..//example.com", "javascript:alert(1)"]) {
    const { page, context } = await visitor();
    await page.goto(`${APP}/login?next=${encodeURIComponent(next)}`);
    await fill(page, { Email: EMAIL.viewer, Password: PASSWORD });
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL(`${APP}/`);
    await context.close();
  }
});

test("a new person chooses a password from a link and sees only their project", async () => {
  const admin = await as("admin");
  await open(admin.page, "/users");
  await admin.page.getByRole("button", { name: "Create user" }).click();
  const form = sheet(admin.page);
  await fill(form, { "Full name": "Nasrin Akter", Email: "nasrin@example.com", "Phone number": "01711-222333" });
  await pick(form, "Role", /^Site Supervisor/);
  await form.getByRole("button", { name: "Create user" }).click();
  await form.getByText("Choose at least one project").waitFor();
  await form.getByLabel(/Vatara/).click();
  await form.getByRole("button", { name: "Create user" }).click();
  const dialog = admin.page.getByRole("dialog", { name: "Password link for Nasrin Akter" });
  const link = await dialog.getByLabel("Link").inputValue();
  assert.match(link, new RegExp(`^${APP}/set-password#`));
  await admin.context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await dialog.getByRole("button", { name: "Copy" }).click();
  await dialog.getByRole("button", { name: "Copied" }).waitFor();
  assert.equal(await admin.page.evaluate(() => navigator.clipboard.readText()), link);
  await shot(admin.page, "password-link");
  await dialog.getByRole("button", { name: "Close" }).first().click();
  await admin.page.getByText("No password chosen yet").locator("visible=true").first().waitFor();

  const guest = await visitor();
  await guest.page.goto(link);
  await guest.page.getByText("nasrin@example.com").waitFor();
  await fill(guest.page, { "New password": "short", "Repeat the new password": "shorter" });
  await guest.page.getByRole("button", { name: "Save password and sign in" }).click();
  await guest.page.getByText("Use at least 10 characters").waitFor();
  await guest.page.getByText("The two passwords are different").waitFor();
  await fill(guest.page, { "New password": "a-good-long-one", "Repeat the new password": "a-good-long-one" });
  await guest.page.getByRole("button", { name: "Save password and sign in" }).click();
  await guest.page.waitForURL(`${APP}/`);
  await open(guest.page, "/projects");
  assert.equal(await guest.page.locator("main a[href^='/projects/prj-']").evaluateAll((links) => new Set(links.map((item) => item.getAttribute("href"))).size), 1);
  await guest.page.goto(`${APP}/users`);
  await guest.page.getByText(/role cannot open/).waitFor();
  none(guest.problems);

  const again = await visitor();
  await again.page.goto(link);
  await again.page.getByText("This link has been used or has expired").waitFor();

  // Taking the account away ends the session that is open elsewhere.
  await rowMenu(admin.page, "Nasrin Akter", "Edit access");
  await sheet(admin.page).getByLabel("Active").click();
  await sheet(admin.page).getByRole("button", { name: "Save user" }).click();
  await toast(admin.page, "User saved");
  await guest.page.reload();
  await guest.page.waitForURL("**/login**");
  none(admin.problems);
});

test("changing your own password", async () => {
  const { page, context } = await visitor();
  const other = await as("accountant");
  await signIn(page, EMAIL.accountant);
  await page.waitForURL(`${APP}/`);
  await open(page, "/profile");
  const save = page.locator("form", { hasText: "Current password" }).getByRole("button", { name: "Save changes" });
  await fill(page, { "Current password": "not-this-one", "New password": "another-long-one", "Repeat the new password": "another-long-one" });
  await save.click();
  await toast(page, "The current password is not right.");
  await fill(page, { "Current password": PASSWORD });
  await save.click();
  await toast(page, "Password changed");
  await open(page, "/expenses");
  await other.page.goto(`${APP}/`);
  await other.page.waitForURL("**/login**");
  const denied = await context.request.post(`${APP}/api/v1/auth/login`, { data: { email: EMAIL.accountant, password: PASSWORD } });
  assert.equal(denied.status(), 401);
});

test("a Super Admin looks at the app as someone else, without being able to change it", async () => {
  const { page, problems } = await as("admin");
  await open(page, "/");
  await page.getByRole("button", { name: /^Account/ }).click();
  await page.getByRole("menuitem", { name: /Razzak/ }).click();
  await page.getByText(/You are seeing the app as .*Razzak/).waitFor();
  await settled(page);
  assert.equal(await page.getByRole("link", { name: "Settings" }).count(), 0);
  await shot(page, "viewing-as");
  await record(page, "Record material use");
  const form = sheet(page);
  await pick(form, "Project", /./);
  await pick(form, "Material", /./);
  await fill(form, { Quantity: "1" });
  await form.getByRole("button", { name: /Record|Save/ }).last().click();
  await toast(page, "nothing can be changed");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Back to your account" }).click();
  await page.getByText(/You are seeing the app as/).waitFor({ state: "detached" });
  await settled(page);
  await page.getByRole("link", { name: "Settings" }).first().waitFor();
  none(problems, /^403 POST/);
});

test("the app says so when the server is away, and recovers", async () => {
  const { page } = await as("manager");
  await page.route("**/api/v1/workspace**", (route) => route.abort());
  await page.goto(`${APP}/projects`);
  await page.getByText("The records could not be loaded").waitFor();
  await page.unroute("**/api/v1/workspace**");
  await page.getByRole("button", { name: "Try again" }).click();
  await settled(page);
});
