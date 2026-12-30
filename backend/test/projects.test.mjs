import assert from "node:assert/strict";
import { test } from "node:test";
import { as, client, daysFrom, login, PNG, refused, request, sum, today } from "./helpers.mjs";

const project = (extra = {}) => ({
  code: `TST-${Math.random().toString(36).slice(2, 8)}`,
  name: "Test house",
  type: "Residential",
  status: "active",
  location: { division: "Chattogram", district: "Cumilla", upazila: "Homna", address: "Road 1" },
  land: { area: 5, unit: "Decimal", purchasePrice: 1000000, registrationCost: 0, developmentCost: 0, documentIds: [] },
  budget: { land: 1000000, construction: 5000000, additional: 0 },
  startDate: daysFrom(today, -30),
  expectedEndDate: daysFrom(today, 300),
  ...extra,
});

test("a new project gets ten stages, an investment and files", async () => {
  const me = await as("admin");
  const cover = (await me.upload(PNG, "cover.png")).data;
  const deed = (await me.upload(PNG, "দলিল.png")).data;
  assert.equal(deed.name, "দলিল.png");
  const { code } = await me.ok.get("/projects/next-code?district=Cumilla&type=Residential");
  assert.match(code, /^CUM-RES-\d{3}$/);
  const body = project({ code, coverId: cover.id, initialInvestment: 250000 });
  body.land.documentIds = [deed.id];
  const made = await me.ok.post("/projects", body);
  const found = await me.ok.get(`/projects/${made.id}`);
  assert.equal(found.stages.length, 10);
  assert.equal(found.cover.id, cover.id);
  assert.equal(found.land.documents[0].id, deed.id);
  const [money] = await me.ok.get(`/investments?projectId=${made.id}`);
  assert.deepEqual([money.amount, money.source, money.date], [250000, "Initial investment", daysFrom(today, -30)]);
  refused(await me.post("/projects", project({ code: code.toLowerCase() })), 409, /already in use/);

  // Leaving a file out of an edit deletes it.
  const { initialInvestment, ...edit } = body;
  const saved = await me.ok.put(`/projects/${made.id}`, { ...edit, name: "Renamed", coverId: undefined, land: { ...edit.land, documentIds: [] } });
  assert.deepEqual([saved.name, saved.cover, saved.land.documents.length], ["Renamed", undefined, 0]);
  refused(await me.get(`/files/${cover.id}`), 404);
  refused(await me.get(`/files/${deed.id}`), 404);
});

test("impossible projects are refused", async () => {
  const me = await as("admin");
  const base = project();
  const bad = [{ name: "" }, { expectedEndDate: daysFrom(today, -60) }, { status: "completed" }, { status: "lost" }, { budget: { ...base.budget, construction: 0 } }, { land: { ...base.land, area: 0 } }, { land: { ...base.land, unit: "Mile" } }, { location: { ...base.location, latitude: 23 } }, { location: { ...base.location, latitude: 60, longitude: 90 } }, { location: undefined }, { budget: null }];
  for (const extra of bad) refused(await me.post("/projects", project(extra)), 400);
  refused(await me.post("/projects", project({ managerId: "nobody" })), 404);
});

test("someone limited to certain projects sees the one they create", async () => {
  const me = await as("manager");
  const made = await me.ok.post("/projects", project());
  assert.ok((await me.ok.get("/workspace?only=projects")).projects.some((row) => row.id === made.id));
});

test("archive and restore", async () => {
  const me = await as("admin");
  const made = await me.ok.post("/projects", project());
  await me.ok.post(`/projects/${made.id}/archive`);
  assert.ok(!(await me.ok.get("/projects?pageSize=200")).some((row) => row.id === made.id));
  assert.ok((await me.ok.get("/projects?archived=true")).some((row) => row.id === made.id));
  assert.equal((await me.ok.post(`/projects/${made.id}/restore`)).archived, false);
  refused(await (await as("manager")).post("/projects/prj-cumilla/archive"), 403);
});

test("progress moves its stage", async () => {
  const me = await as("admin");
  const made = await me.ok.post("/projects", project());
  const [stage, second] = (await me.ok.get(`/projects/${made.id}`)).stages;
  const photo = (await me.upload(PNG)).data;
  const report = (percent, extra) => ({ stageId: stage.id, percent, date: today, notes: "Work", photoIds: [], ...extra });
  const update = await me.ok.post(`/projects/${made.id}/progress`, report(40, { photoIds: [photo.id] }));
  assert.equal(update.photos.length, 1);
  let now = (await me.ok.get(`/projects/${made.id}`)).stages[0];
  assert.deepEqual([now.percent, now.status, now.startDate], [40, "in-progress", today]);
  await me.ok.post(`/projects/${made.id}/progress`, report(100));
  now = (await me.ok.get(`/projects/${made.id}`)).stages[0];
  assert.deepEqual([now.status, now.actualEndDate], ["completed", today]);
  for (const extra of [{ percent: 101 }, { notes: "" }, { percent: -1 }]) refused(await me.post(`/projects/${made.id}/progress`, report(10, extra)), 400);
  refused(await me.post("/projects/prj-cumilla/progress", report(10)), 404);
  await me.ok.delete(`/progress/${update.id}`);
  refused(await me.get(`/files/${photo.id}`), 404);
  assert.equal((await me.ok.get(`/projects/${made.id}/progress`)).length, 1);

  const late = await me.ok.put(`/stages/${second.id}`, { percent: 50, startDate: daysFrom(today, -20), expectedEndDate: daysFrom(today, -1) });
  assert.equal(late.status, "delayed");
  assert.equal((await me.ok.put(`/stages/${second.id}`, { percent: 0 })).status, "not-started");
  refused(await me.put(`/stages/${second.id}`, { percent: 5, startDate: today, expectedEndDate: daysFrom(today, -1) }), 400);
});

test("categories", async () => {
  const me = await as("admin");
  const body = { name: "Lifts", icon: "other", color: "#112233", active: true };
  const made = await me.ok.post("/categories", body);
  refused(await me.post("/categories", { ...body, name: "LIFTS" }), 409);
  const child = await me.ok.post("/categories", { ...body, name: "Motor", parentId: made.id });
  refused(await me.post("/categories", { ...body, name: "Bolt", parentId: child.id }), 409, /main category/);
  refused(await me.put(`/categories/${made.id}`, { ...body, parentId: "cat-labor" }), 409, /has subcategories/);
  refused(await me.delete(`/categories/${made.id}`), 409, /subcategories/);
  assert.equal((await me.ok.patch(`/categories/${child.id}/active`, { active: false })).active, false);
  await me.ok.delete(`/categories/${child.id}`);
  await me.ok.delete(`/categories/${made.id}`);
  refused(await me.delete("/categories/cat-land-purchase"), 409, /bills booked/);
  refused(await me.post("/categories", { ...body, color: "red" }), 400);
});

test("settings change part by part and protect names in use", async () => {
  const me = await as("admin");
  const before = await me.ok.get("/settings");
  const after = await me.ok.patch("/settings", { dateFormat: "yyyy-MM-dd", units: [...before.units, "Drum"] });
  assert.deepEqual([after.dateFormat, after.units.at(-1), after.company.name], ["yyyy-MM-dd", "Drum", before.company.name]);
  await me.ok.patch("/settings", { units: before.units });
  refused(await me.patch("/settings", { units: before.units.filter((name) => name !== "Bag") }), 409, /Bag is in use/);
  refused(await me.patch("/settings", { projectTypes: ["Hotel"] }), 409, /in use/);
  refused(await me.patch("/settings", {}), 400);
  refused(await me.patch("/settings", { customUpazilas: { Cumilla: [5] } }), 400);
  refused(await me.patch("/settings", { currency: { ...before.currency, decimals: 3 } }), 400);
  assert.deepEqual((await me.ok.patch("/settings", { customUpazilas: { Cumilla: ["New Thana"] } })).customUpazilas, { Cumilla: ["New Thana"] });
  const logo = (await me.upload(PNG)).data;
  const { logo: _, ...company } = before.company;
  assert.equal((await me.ok.patch("/settings", { company: { ...company, logoId: logo.id } })).company.logo.id, logo.id);
  assert.equal((await (await as("viewer")).get(`/files/${logo.id}`)).status, 200);
});

test("files are checked by their content", async () => {
  const me = await as("admin");
  refused(await me.upload(Buffer.from("<svg onload=alert(1)>"), "x.png"), 400, /not a supported/);
  refused(await me.upload(Buffer.from("<html><script>"), "x.pdf"), 400);
  refused(await me.upload(Buffer.alloc(0), "x.png"), 400);
  const big = Buffer.concat([PNG, Buffer.alloc(15 * 1024 * 1024)]);
  refused(await me.upload(big), 413);
  const pdf = (await me.upload(Buffer.from("%PDF-1.4\n%%EOF"), "../../etc/plan.pdf")).data;
  assert.equal(pdf.mimeType, "application/pdf");
  assert.ok(!pdf.name.includes("/"));
  const opened = await me.get(`/files/${pdf.id}`);
  assert.deepEqual([opened.text, opened.headers.get("content-type")], ["%PDF-1.4\n%%EOF", "application/pdf"]);
  assert.equal(opened.headers.get("x-content-type-options"), "nosniff");
  assert.match(opened.headers.get("content-security-policy"), /default-src 'none'/);
  assert.match((await me.get(`/files/${pdf.id}?download=true`)).headers.get("content-disposition"), /^attachment/);
});

test("reading alerts is remembered for each person", async () => {
  const me = await as("viewer");
  await me.ok.post("/notifications/read", { ids: ["due:a", "due:b", "due:a"] });
  await me.ok.post("/notifications/read", { ids: ["due:b"] });
  assert.deepEqual((await me.ok.get("/workspace?only=roles")).settings.readNotificationIds.sort(), ["due:a", "due:b"]);
  assert.deepEqual((await (await as("manager")).ok.get("/workspace?only=roles")).settings.readNotificationIds, []);
});

test("restoring the sample keeps people and their passwords", async () => {
  const me = client(await login("admin"));
  await me.ok.post("/users", { name: "Kept", email: "kept@example.com", phone: "01711-000009", roleId: "role-viewer", active: true, allProjects: false, projectIds: ["prj-cumilla"] });
  refused(await (await as("accountant")).post("/settings/restore-sample"), 403);
  await me.ok.post("/settings/restore-sample");
  const data = await me.ok.get("/workspace");
  assert.ok(!data.projects.some((row) => row.name === "Renamed"));
  assert.equal(data.settings.dateFormat, "d MMM yyyy");
  assert.deepEqual(data.users.find((row) => row.email === "kept@example.com").projectIds, ["prj-cumilla"]);
  assert.deepEqual(data.users.find((row) => row.id === "usr-05").projectIds, ["prj-cumilla"]);
  assert.equal((await request("POST", "/auth/login", { body: { email: "anwarul@nirmanledger.example", password: "Test-password-1" } })).status, 200);
  assert.equal((await me.post("/investments", { projectId: "prj-cumilla", purpose: "land", source: "After", amount: 1, date: today, method: "Cash" })).status, 201);
  assert.ok(sum(data.expenses, (row) => row.amount) > 0);
});
