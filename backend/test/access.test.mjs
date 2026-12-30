import assert from "node:assert/strict";
import { test } from "node:test";
import { as, bill, client, PNG, refused, request, today } from "./helpers.mjs";

const PLAN = { admin: "all", manager: ["prj-cumilla", "prj-coxsbazar"], accountant: "all", supervisor: ["prj-cumilla"], viewer: ["prj-vatara", "prj-cumilla"] };

for (const [who, projects] of Object.entries(PLAN)) {
  test(`${who} receives only their own projects`, async () => {
    const me = await as(who);
    const data = await me.ok.get("/workspace");
    if (projects === "all") return assert.ok(data.projects.length >= 9);
    assert.deepEqual(data.projects.map((row) => row.id).sort(), [...projects].sort());
    for (const name of ["expenses", "investments", "inventory", "attendance", "documents", "stages", "progress"]) for (const row of data[name]) assert.ok(projects.includes(row.projectId), name);
    const bills = new Set(data.expenses.map((row) => row.id));
    assert.ok(data.payments.every((row) => bills.has(row.expenseId)));
    assert.ok(data.employees.every((row) => !row.projectId || projects.includes(row.projectId)));
    assert.ok(data.activity.every((row) => !row.projectId || projects.includes(row.projectId)));
    assert.ok(data.users.filter((row) => row.id !== data.settings.currentUserId).every((row) => row.email === "" && row.phone === ""));
    assert.equal(data.roles.length, 1);
  });
}

test("lists, single records, reports and search are limited too", async () => {
  const me = await as("supervisor");
  const all = await as("admin");
  for (const path of ["/projects", "/expenses", "/stock/movements", "/attendance", "/documents"]) {
    const rows = await me.ok.get(`${path}?pageSize=200`);
    assert.ok(rows.length && rows.every((row) => (row.projectId ?? row.id) === "prj-cumilla"), path);
  }
  // Searching and filtering narrow the limit. They never replace it.
  const words = { "/projects": "a", "/expenses": "a", "/stock/movements": "e", "/attendance": "a", "/documents": "a", "/investments": "a", "/payments": "a" };
  for (const [path, word] of Object.entries(words)) {
    const viewer = await as("viewer");
    const bills = new Set((await viewer.ok.get("/workspace?only=expenses")).expenses.map((row) => row.id));
    const rows = await viewer.ok.get(`${path}?pageSize=200&search=${word}`);
    assert.ok(rows.length && rows.every((row) => ["prj-vatara", "prj-cumilla"].includes(row.projectId ?? row.id) || bills.has(row.expenseId)), path);
    assert.equal((await viewer.ok.get(`${path}?search=${word}&projectId=prj-gazipur`).catch(() => [])).length, 0, path);
  }
  const other = (await all.ok.get("/expenses?projectId=prj-vatara&pageSize=1"))[0];
  refused(await me.get(`/expenses/${other.id}`), 404);
  refused(await me.get("/projects/prj-vatara"), 404);
  refused(await me.get("/projects/prj-vatara/progress"), 404);
  assert.equal((await me.ok.get("/projects?search=vatara")).length, 0);
  const found = await me.ok.get("/search?q=vatara");
  assert.ok(Object.values(found).flat().every((row) => !row.projectId || row.projectId === "prj-cumilla"));
  const viewer = await as("viewer");
  assert.equal((await viewer.ok.get("/reports/budget-vs-actual")).length, 2);
  assert.equal((await viewer.ok.get("/finance/summary")).projects.length, 2);
  assert.equal((await viewer.ok.get("/dashboard?projectId=prj-gazipur")).period.bills, 0);
});

test("writes outside the role are refused", async () => {
  const viewer = await as("viewer");
  const id = (await viewer.ok.get("/expenses?pageSize=1"))[0].id;
  const attempts = [
    ["post", "/projects", {}], ["put", "/projects/prj-cumilla", {}], ["post", "/projects/prj-cumilla/archive"], ["post", "/projects/prj-cumilla/progress", {}], ["put", "/stages/prj-cumilla-stage-1", {}],
    ["post", "/expenses", bill()], ["put", `/expenses/${id}`, bill()], ["delete", `/expenses/${id}`], ["post", "/payments", {}], ["delete", "/payments/pay-0001"], ["post", "/investments", {}], ["delete", "/investments/inv-0001"],
    ["post", "/materials", {}], ["post", "/stock/movements", {}], ["post", "/suppliers", {}], ["delete", "/suppliers/sup-gomti"], ["post", "/employees", {}], ["put", "/attendance", {}], ["post", "/employees/emp-01/wages", {}],
    ["post", "/documents", {}], ["delete", "/documents/doc-0001"], ["get", "/users"], ["get", "/roles"], ["post", "/users", {}], ["post", "/roles", {}], ["patch", "/settings", {}], ["post", "/settings/restore-sample"], ["post", "/categories", {}],
  ];
  for (const [method, path, body] of attempts) refused(await viewer[method](path, body), 403);
});

test("writes into someone else's project are refused", async () => {
  const me = await as("supervisor");
  refused(await me.post("/expenses", bill({ projectId: "prj-vatara" })), 404);
  refused(await me.post("/projects/prj-vatara/progress", { stageId: "prj-vatara-stage-1", percent: 5, date: today, notes: "x", photoIds: [] }), 404);
  refused(await me.post("/stock/movements", { materialId: "mat-cement", projectId: "prj-vatara", type: "usage", quantity: 1, date: today }), 404);
  refused(await me.put("/attendance", { date: today, entries: [{ employeeId: "emp-02", projectId: "prj-vatara", status: "present" }] }), 404);
  refused(await me.put("/stages/prj-vatara-stage-3", { percent: 5 }), 404);
});

async function person(admin, name, permissions, extra = {}) {
  const role = await admin.ok.post("/roles", { name, permissions });
  const { passwordLink, user } = await admin.ok.post("/users", { name, email: `${name.replaceAll(" ", "")}@example.com`, phone: "01711-000003", roleId: role.id, active: true, allProjects: true, projectIds: [], ...extra });
  const set = await request("POST", "/auth/set-password", { body: { token: passwordLink.token, password: "Some-password-1" } });
  return { me: client(set.data.accessToken), role, user };
}

test("a role gets only the records its screens show", async () => {
  const admin = await as("admin");
  const { me } = await person(admin, "Store Keeper", [{ module: "materials", actions: ["view"] }]);
  const data = await me.ok.get("/workspace");
  assert.ok(data.materials.length && data.inventory.length && data.expenses.length);
  assert.ok(data.expenses.every((row) => row.materialId));
  for (const name of ["investments", "attendance", "documents", "employees", "capital", "progress", "stages"]) assert.equal(data[name].length, 0, name);
  assert.ok(data.projects.every((row) => row.budget.construction === 0 && row.land.purchasePrice === 0));
  assert.ok(data.activity.every((row) => row.module === "materials"));

  const { me: buyer } = await person(admin, "Buyer", [{ module: "expenses", actions: ["view"] }]);
  const people = (await buyer.ok.get("/workspace")).employees;
  assert.ok(people.length && people.every((row) => row.wage === 0 && row.phone === "" && row.address === ""));
});

test("nobody can give away or take over more access than they have", async () => {
  const admin = await as("admin");
  const all = ["view", "create", "edit", "delete"];
  const { me, role, user } = await person(admin, "Office Manager", [{ module: "users", actions: all }, { module: "projects", actions: ["view"] }], { allProjects: false, projectIds: ["prj-cumilla"] });
  const base = { name: "New", email: "new@example.com", phone: "01711-000004", active: true, allProjects: false, projectIds: [], roleId: role.id };
  refused(await me.post("/users", { ...base, roleId: "role-super-admin" }), 403);
  refused(await me.post("/users", { ...base, roleId: "role-accountant" }), 403);
  refused(await me.post("/users", { ...base, allProjects: true }), 403);
  refused(await me.post("/users", { ...base, projectIds: ["prj-vatara"] }), 403);
  refused(await me.put(`/users/${user.id}`, { ...base, name: "Self", email: "self@example.com", roleId: "role-super-admin" }), 403);
  refused(await me.post("/users/usr-01/password-link"), 403);
  refused(await me.delete("/users/usr-04"), 403);
  refused(await me.post("/roles", { name: "Bigger", permissions: [{ module: "finance", actions: ["view"] }] }), 403);
  refused(await me.put("/roles/role-viewer", { name: "Viewer", permissions: [{ module: "projects", actions: ["view"] }] }), 403);
  assert.equal((await me.post("/users", { ...base, projectIds: ["prj-cumilla"] })).status, 201);
});

test("a file opens only for people who may see its record", async () => {
  const admin = await as("admin");
  const { data: file } = await admin.upload(PNG, "scan.png");
  const viewer = await as("viewer");
  refused(await viewer.get(`/files/${file.id}`), 404);
  refused(await viewer.post("/documents", { title: "Mine", type: "Land Deed", projectId: "prj-cumilla", fileId: file.id, uploadedAt: today }), 403);
  const manager = await as("manager");
  refused(await manager.post("/documents", { title: "Mine", type: "Land Deed", projectId: "prj-cumilla", fileId: file.id, uploadedAt: today }), 400, /no longer available/);
  await admin.ok.post("/documents", { title: "Plan", type: "Project Drawing", projectId: "prj-gazipur", fileId: file.id, uploadedAt: today });
  refused(await viewer.get(`/files/${file.id}`), 404);
  assert.equal((await (await as("accountant")).get(`/files/${file.id}`)).status, 200);
});
