import assert from "node:assert/strict";
import { test } from "node:test";
import { as, near, sum, today } from "./helpers.mjs";

// Works every figure out again from the raw records, then compares it with what the database added up.
const me = await as("admin");
const db = await me.ok.get("/workspace");
const paidOf = (id) => sum(db.payments.filter((row) => row.expenseId === id), (row) => row.amount);
const bills = db.expenses.map((row) => ({ ...row, paid: paidOf(row.id), due: Math.max(0, row.amount - paidOf(row.id)), root: db.categories.find((item) => item.id === row.categoryId).parentId ?? row.categoryId }));
const RANGE = { from: "2026-04-01", to: "2026-10-31" };
const inRange = (row) => row.date >= RANGE.from && row.date <= RANGE.to;
const projectOf = (id) => db.projects.find((row) => row.id === id);

test("the dashboard", async () => {
  for (const projectId of ["", "prj-cumilla"]) {
    const mine = (row) => !projectId || row.projectId === projectId;
    const view = await me.ok.get(`/dashboard?from=${RANGE.from}&to=${RANGE.to}${projectId && `&projectId=${projectId}`}`);
    const spentBills = bills.filter((row) => mine(row) && inRange(row));
    const money = db.investments.filter((row) => mine(row) && inRange(row));
    near(view.period.spent, sum(spentBills, (row) => row.amount), "spent");
    assert.equal(view.period.bills, spentBills.length);
    near(view.period.landInvested, sum(money.filter((row) => row.purpose === "land"), (row) => row.amount), "land");
    near(view.period.constructionInvested, sum(money.filter((row) => row.purpose !== "land"), (row) => row.amount), "construction");
    near(view.position.outstanding, sum(bills.filter(mine), (row) => row.due), "outstanding");
    near(view.position.overdue, sum(bills.filter((row) => mine(row) && row.dueDate && row.dueDate < today), (row) => row.due), "overdue");
    near(view.position.available, sum(db.investments.filter(mine), (row) => row.amount) - sum(bills.filter(mine), (row) => row.paid), "available");
    const budget = sum(db.projects.filter((row) => !projectId || row.id === projectId), (row) => row.budget.land + row.budget.construction + row.budget.additional);
    near(view.position.remaining, budget - sum(bills.filter(mine), (row) => row.amount), "remaining");
    near(sum(view.byMonth, (row) => row.spent), view.period.spent, "months");
    near(sum(view.byCategory, (row) => row.amount), view.period.spent, "categories");
    near(sum(view.byProject, (row) => row.spent), view.period.spent, "projects");
    for (const row of view.byCategory) near(row.amount, sum(spentBills.filter((item) => item.root === row.categoryId), (item) => item.amount), row.categoryId);
    assert.equal(view.recent.length, 8);
  }
  const all = await me.ok.get("/dashboard");
  assert.equal(all.byMonth.length, new Set(all.byMonth.map((row) => row.month)).size);
  assert.equal(sum(Object.values(all.projects), (count) => count), db.projects.filter((row) => !row.archived).length);
  const none = await me.ok.get("/dashboard?from=1990-01-01&to=1990-02-01");
  assert.deepEqual([none.period.spent, none.byMonth, none.byCategory], [0, [], []]);
});

const report = (slug, query = "") => me.ok.get(`/reports/${slug}${query}`);
const range = `?from=${RANGE.from}&to=${RANGE.to}`;

test("reports about bills", async () => {
  const used = bills.filter(inRange);
  for (const row of await report("project-expenses", range)) near(row.spent, sum(used.filter((item) => item.projectId === row.projectId), (item) => item.amount), row.project);
  for (const row of await report("category-expenses", range)) near(row.due, sum(used.filter((item) => item.root === row.categoryId), (item) => item.due), row.category);
  for (const row of await report("supplier-purchases", range)) near(row.paid, sum(used.filter((item) => item.supplierId === row.supplierId), (item) => item.paid), row.supplier);
  for (const row of await report("material-purchases", range)) near(row.quantity, sum(used.filter((item) => item.materialId === row.materialId), (item) => item.quantity), row.material);
  const dhaka = bills.filter((item) => projectOf(item.projectId).location.division === "Dhaka");
  near(sum(await report("project-expenses", "?division=Dhaka"), (row) => row.spent), sum(dhaka, (item) => item.amount));
  near(sum(await report("project-expenses", "?categoryId=cat-labor"), (row) => row.spent), sum(bills.filter((item) => item.root === "cat-labor"), (item) => item.amount));
  const owed = await report("outstanding-payments");
  assert.equal(owed.length, bills.filter((item) => item.due > 0).length);
  assert.equal(owed.filter((row) => row.overdue).length, bills.filter((item) => item.due > 0 && item.dueDate && item.dueDate < today).length);
});

test("reports about money and time", async () => {
  for (const row of await report("location-investment", range)) {
    const ids = db.projects.filter((item) => item.location.district === row.district).map((item) => item.id);
    near(row.invested, sum(db.investments.filter((item) => ids.includes(item.projectId) && inRange(item)), (item) => item.amount), row.district);
    near(row.spent, sum(bills.filter((item) => ids.includes(item.projectId) && inRange(item)), (item) => item.amount), row.district);
  }
  const months = await report("monthly-expenses");
  near(sum(months, (row) => row.paid), sum(db.payments, (row) => row.amount));
  const years = await report("yearly-financials");
  near(years.at(-1).owed, sum(bills, (row) => row.amount) - sum(db.payments, (row) => row.amount));
  near(years.at(-1).closing, sum(db.investments, (row) => row.amount) - sum(db.payments, (row) => row.amount));
  const WEIGHTS = [5, 5, 15, 30, 12, 8, 7, 13, 3, 2];
  for (const row of await report("budget-vs-actual")) {
    const stages = db.stages.filter((item) => item.projectId === row.projectId);
    near(row.progress, sum(stages, (item) => (item.percent * WEIGHTS[item.order - 1]) / 100), row.project);
    near(row.spent, sum(bills.filter((item) => item.projectId === row.projectId), (item) => item.amount), row.project);
  }
  assert.equal((await report("project-progress")).length, db.projects.length);
  assert.equal((await me.get("/reports/nothing")).status, 404);
});

test("stock levels", async () => {
  const lines = await me.ok.get("/stock");
  for (const line of lines) near(line.remaining, sum(db.inventory.filter((row) => row.projectId === line.projectId && row.materialId === line.materialId), (row) => row.quantity), line.name);
  assert.ok(lines.every((line) => line.remaining >= 0));
  assert.equal((await me.ok.get("/stock?low=true")).length, lines.filter((line) => line.low).length);
});

test("sample bills are quantity times price", () => {
  for (const row of db.expenses) near(row.amount, row.quantity * row.unitPrice, row.number);
});

test("part of the workspace can be read on its own", async () => {
  const part = await me.ok.get("/workspace?only=payments,capital");
  assert.deepEqual(Object.keys(part).sort(), ["capital", "payments", "session", "settings"]);
  near(sum(part.capital, (row) => row.amount), sum(db.investments, (row) => row.amount));
  assert.equal((await me.get("/workspace?only=secrets")).status, 400);
});
