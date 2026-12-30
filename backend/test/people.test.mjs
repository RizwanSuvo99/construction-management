import assert from "node:assert/strict";
import { test } from "node:test";
import { as, bill, client, daysFrom, login, near, refused, today } from "./helpers.mjs";

const purchase = (extra) => bill({ categoryId: "cat-cement", title: "Cement", payeeType: "supplier", supplierId: "sup-gomti", materialId: "mat-cement", unit: "Bag", quantity: 100, unitPrice: 500, projectId: "prj-rangpur", ...extra });
const level = async (me, projectId = "prj-rangpur") => (await me.ok.get(`/stock?projectId=${projectId}`)).find((row) => row.materialId === "mat-cement")?.remaining ?? 0;
const use = (me, quantity, extra) => me.post("/stock/movements", { materialId: "mat-cement", projectId: "prj-rangpur", type: "usage", quantity, date: today, ...extra });

test("stock follows bills and never goes below zero", async () => {
  const me = await as("admin");
  const start = await level(me);
  const made = await me.ok.post("/expenses", purchase());
  near(await level(me), start + 100);
  const results = await Promise.all(Array.from({ length: 5 }, () => use(me, start + 40)));
  assert.equal(results.filter((row) => row.status === 201).length, 1 + Math.floor((60 - 0.001) / (start + 40)));
  refused(await use(me, 100000), 409, /is in stock at this project/);
  refused(await use(me, -5), 400);
  refused(await use(me, 0), 400);
  refused(await me.delete(`/expenses/${made.id}`), 409, /already been used/);
  refused(await me.put(`/expenses/${made.id}`, purchase({ projectId: "prj-sylhet" })), 409, /already been used/);
  refused(await me.put(`/expenses/${made.id}`, purchase({ quantity: 1 })), 409);
  await me.ok.put(`/expenses/${made.id}`, purchase({ quantity: 200 }));
  refused(await me.post("/expenses", purchase({ unit: "Ton" })), 400, /stocked by the Bag/);
  const [bought] = (await me.ok.get("/stock/movements?projectId=prj-rangpur&type=purchase&materialId=mat-cement&pageSize=200")).filter((row) => row.expenseId === made.id);
  refused(await me.delete(`/stock/movements/${bought.id}`), 409, /belongs to a bill/);
});

test("adjustments carry a sign", async () => {
  const me = await as("admin");
  const start = await level(me);
  const added = await me.ok.post("/stock/movements", { materialId: "mat-cement", projectId: "prj-rangpur", type: "adjustment", quantity: 7, date: today });
  await me.ok.post("/stock/movements", { materialId: "mat-cement", projectId: "prj-rangpur", type: "adjustment", quantity: -(start + 3), date: today });
  near(await level(me), 4);
  refused(await me.delete(`/stock/movements/${added.id}`), 409, /Later usage/);
  refused(await me.post("/stock/movements", { materialId: "mat-cement", projectId: "prj-rangpur", type: "purchase", quantity: 7, date: today }), 400);
});

test("materials and suppliers with history are protected", async () => {
  const me = await as("admin");
  const material = { name: "Glass", category: "Tiles", unit: "Sq ft", expenseCategoryId: "cat-cement", reorderLevel: 5 };
  const made = await me.ok.post("/materials", material);
  assert.equal((await me.ok.put(`/materials/${made.id}`, { ...material, unit: "Piece" })).unit, "Piece");
  await me.ok.delete(`/materials/${made.id}`);
  refused(await me.delete("/materials/mat-cement"), 409, /stock history/);
  refused(await me.put("/materials/mat-cement", { ...material, unit: "Kg" }), 409, /cannot be changed/);
  refused(await me.post("/materials", { ...material, reorderLevel: -1 }), 400);
  const supplier = { company: "Glass House", name: "Rana", phone: "01711-000005", address: "Dhaka", businessType: "Glass" };
  const shop = await me.ok.post("/suppliers", supplier);
  assert.equal((await me.ok.get(`/suppliers/${shop.id}`)).totals.bills, 0);
  await me.ok.put(`/suppliers/${shop.id}`, { ...supplier, email: "shop@example.com" });
  await me.ok.delete(`/suppliers/${shop.id}`);
  refused(await me.delete("/suppliers/sup-gomti"), 409, /bills on record/);
  for (const extra of [{ phone: "123" }, { email: "x" }, { company: "" }]) refused(await me.post("/suppliers", { ...supplier, ...extra }), 400);
  refused(await me.put("/suppliers/none", supplier), 404);
});

test("employees, attendance and wages", async () => {
  const me = await as("admin");
  const body = { name: "Jamal", phone: "01711-000006", address: "Dhaka", designation: "Mason", projectId: "prj-cumilla", joiningDate: today, wageType: "daily", wage: 900, status: "active" };
  const person = await me.ok.post("/employees", body);
  assert.match(person.code, /^NL-\d{4}$/);
  const mark = (status, extra) => me.put("/attendance", { date: today, entries: [{ employeeId: person.id, projectId: "prj-cumilla", status, ...extra }] });
  assert.equal((await mark("present")).status, 204);
  assert.equal((await mark("half-day")).status, 204);
  const marks = await me.ok.get(`/attendance?employeeId=${person.id}`);
  assert.deepEqual(marks.map((row) => row.status), ["half-day"]);
  refused(await mark("asleep"), 400);
  refused(await me.put("/attendance", { date: today, entries: [] }), 400);
  refused(await me.put("/attendance", { date: today, entries: [1, 2].map(() => ({ employeeId: person.id, projectId: "prj-cumilla", status: "present" })) }), 400, /twice/);

  const wage = { projectId: "prj-cumilla", units: 2.5, rate: 900, paidAmount: 1000, method: "Cash", date: today };
  const paid = await me.ok.post(`/employees/${person.id}/wages`, wage);
  assert.deepEqual([paid.title, paid.amount, paid.unit, paid.employeeId], ["Wages, Jamal", 2250, "Day", person.id]);
  assert.equal((await me.ok.get(`/expenses/${paid.id}`)).due, 1250);
  refused(await me.post(`/employees/${person.id}/wages`, { ...wage, paidAmount: 99999 }), 409);
  refused(await me.delete(`/employees/${person.id}`), 409, /wage records/);
  await me.ok.delete(`/expenses/${paid.id}`);
  await me.ok.delete(`/employees/${person.id}`);
  assert.equal((await me.ok.get(`/attendance?employeeId=${person.id}`)).length, 0);
  refused(await me.post("/employees", { ...body, wage: 0 }), 400);
  refused(await me.post("/employees", { ...body, projectId: "nope" }), 404);
});

test("deleting a manager leaves the project without one", async () => {
  const me = await as("admin");
  const person = await me.ok.post("/employees", { name: "Boss", phone: "01711-000007", address: "Dhaka", designation: "Project Manager", joiningDate: today, wageType: "monthly", wage: 90000, status: "active" });
  const { id, cover, archived, stages, land, ...project } = await me.ok.get("/projects/prj-khulna");
  const { documents, ...plot } = land;
  await me.ok.put(`/projects/${id}`, { ...project, land: { ...plot, documentIds: [] }, managerId: person.id });
  await me.ok.delete(`/employees/${person.id}`);
  assert.equal((await me.ok.get(`/projects/${id}`)).managerId, undefined);
});

test("users and roles", async () => {
  const me = await as("admin");
  const role = await me.ok.post("/roles", { name: "Auditor", permissions: [{ module: "reports", actions: ["view", "export"] }] });
  refused(await me.post("/roles", { name: "auditor", permissions: [{ module: "reports", actions: ["view"] }] }), 409);
  refused(await me.post("/roles", { name: "Empty", permissions: [] }), 400);
  refused(await me.post("/roles", { name: "Odd", permissions: [{ module: "space", actions: ["view"] }] }), 400);
  refused(await me.put("/roles/role-super-admin", { name: "X", permissions: [{ module: "reports", actions: ["view"] }] }), 409);
  refused(await me.delete("/roles/role-viewer"), 409, /default role/);
  const body = { name: "Aud", email: "aud@example.com", phone: "01711-000008", roleId: role.id, active: true, allProjects: true, projectIds: [] };
  const { user } = await me.ok.post("/users", body);
  refused(await me.post("/users", { ...body, email: "AUD@example.com" }), 409, /already belongs/);
  refused(await me.delete(`/roles/${role.id}`), 409, /another role first/);
  await me.ok.put(`/roles/${role.id}`, { name: "Auditors", permissions: [{ module: "reports", actions: ["view"] }] });
  await me.ok.delete(`/users/${user.id}`);
  await me.ok.delete(`/roles/${role.id}`);
});

test("one administrator always remains", async () => {
  const me = await as("admin");
  const own = { name: "Anwarul Kabir", email: "anwarul@nirmanledger.example", phone: "01713-004182", roleId: "role-super-admin", active: true, allProjects: true, projectIds: [] };
  refused(await me.delete("/users/usr-01"), 409, /account you are using/);
  refused(await me.put("/users/usr-01", { ...own, active: false }), 409);
  refused(await me.put("/users/usr-01", { ...own, roleId: "role-viewer" }), 409, /At least one/);
  // Two administrators demoting each other at the same moment must not both succeed.
  const farhana = { name: "Farhana Akter", email: "farhana@nirmanledger.example", phone: "01819-660273", roleId: "role-super-admin", active: true, allProjects: true, projectIds: [] };
  await me.ok.put("/users/usr-03", farhana);
  const other = client(await login("farhana"));
  const results = await Promise.all([me.put("/users/usr-03", { ...farhana, roleId: "role-viewer" }), other.put("/users/usr-01", { ...own, roleId: "role-viewer" })]);
  assert.equal(results.filter((row) => row.status === 200).length, 1, results.map((row) => row.text).join("\n"));
});

test("your own profile", async () => {
  const me = client(await login("supervisor"));
  const saved = await me.ok.put("/auth/me", { name: "Abdur Razzak", email: "razzak.new@example.com", phone: "01724-615097" });
  assert.equal(saved.email, "razzak.new@example.com");
  refused(await me.put("/auth/me", { name: "A", email: "shirin@nirmanledger.example", phone: "01724-615097" }), 409);
  refused(await me.put("/auth/me", { name: "A", email: "a@example.com", phone: "01724-615097", roleId: "role-super-admin" }), 400);
  assert.ok(daysFrom(today, 0));
});
