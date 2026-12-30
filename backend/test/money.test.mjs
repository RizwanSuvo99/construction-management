import assert from "node:assert/strict";
import { test } from "node:test";
import { as, bill, daysFrom, near, refused, sum, today } from "./helpers.mjs";

test("a bill with a first payment", async () => {
  const me = await as("admin");
  const before = (await me.ok.get("/expenses?sort=-number&pageSize=1"))[0].number;
  const made = await me.ok.post("/expenses", { ...bill(), firstPayment: { amount: 200, method: "Cash", reference: "" } });
  assert.equal(made.number, `EXP-${String(Number(before.slice(4)) + 1).padStart(4, "0")}`);
  assert.equal(made.amount, 1000.5);
  const found = await me.ok.get(`/expenses/${made.id}`);
  assert.deepEqual([found.paid, found.due, found.payments.length], [200, 800.5, 1]);
  assert.equal((await me.ok.get("/activity?pageSize=1"))[0].description, `Added bill ${made.number}`);
});

test("totals are rounded half up to paisa", async () => {
  const me = await as("admin");
  for (const [quantity, unitPrice, amount] of [[1.005, 100, 100.5], [0.333, 0.05, 0.02], [1.115, 1, 1.12], [2.675, 1, 2.68]]) assert.equal((await me.ok.post("/expenses", bill({ quantity, unitPrice }))).amount, amount);
});

test("details that cannot be right are refused", async () => {
  const me = await as("admin");
  const bad = [{ quantity: 0 }, { quantity: -1 }, { unitPrice: 0 }, { unitPrice: 1.234 }, { quantity: 1.2345 }, { title: " " }, { date: "2026-02-31" }, { date: "soon" }, { payeeType: "friend" }, { payeeType: "supplier", supplierId: undefined }, { payeeName: "" }, { dueDate: daysFrom(today, -5) }, { surprise: 1 }, { quantity: "5" }, { title: "x".repeat(300) }, { title: "a\u0000b" }];
  for (const extra of bad) refused(await me.post("/expenses", bill(extra)), 400);
  refused(await me.post("/expenses", bill({ projectId: "nope" })), 404);
  refused(await me.post("/expenses", bill({ categoryId: "nope" })), 404);
  refused(await me.post("/expenses", bill({ payeeType: "supplier", supplierId: "nope" })), 404);
  refused(await me.post("/expenses", { ...bill(), firstPayment: { amount: 5000, method: "Cash" } }), 409, /more than the bill total/);
});

test("payments never exceed what is due, even at the same moment", async () => {
  const me = await as("admin");
  const { id } = await me.ok.post("/expenses", bill({ quantity: 1, unitPrice: 1000 }));
  const pay = (amount) => me.post("/payments", { expenseId: id, amount, date: today, method: "bKash" });
  const results = await Promise.all(Array.from({ length: 8 }, () => pay(300)));
  assert.equal(results.filter((row) => row.status === 201).length, 3);
  assert.equal(new Set(results.filter((row) => row.data).map((row) => row.data.number)).size, 3);
  refused(await pay(100.01), 409, /more than the amount still due/);
  const last = (await pay(100)).data;
  assert.equal((await me.ok.get(`/expenses/${id}`)).due, 0);
  refused(await me.put(`/expenses/${id}`, bill({ quantity: 1, unitPrice: 999 })), 409, /already been paid/);
  await me.ok.delete(`/payments/${last.id}`);
  assert.equal((await me.ok.put(`/expenses/${id}`, bill({ quantity: 1, unitPrice: 900 }))).amount, 900);
  await me.ok.delete(`/expenses/${id}`);
  refused(await me.get(`/expenses/${id}`), 404);
  assert.equal((await me.ok.get(`/payments?expenseId=${id}`)).length, 0);
});

test("two people adding bills at once get different numbers", async () => {
  const me = await as("admin");
  const made = await Promise.all(Array.from({ length: 10 }, () => me.ok.post("/expenses", bill())));
  assert.equal(new Set(made.map((row) => row.number)).size, 10);
});

test("changing the payee type drops the old payee", async () => {
  const me = await as("admin");
  const made = await me.ok.post("/expenses", bill({ payeeType: "supplier", supplierId: "sup-gomti", payeeName: "Left over" }));
  assert.deepEqual([made.supplierId, made.payeeName], ["sup-gomti", undefined]);
  const changed = await me.ok.put(`/expenses/${made.id}`, bill({ supplierId: "sup-gomti" }));
  assert.deepEqual([changed.supplierId, changed.payeeName], [undefined, "Someone"]);
});

test("investments: add, edit, delete", async () => {
  const me = await as("admin");
  const body = { projectId: "prj-cumilla", purpose: "construction", source: "Partner", amount: 50000.5, date: today, method: "Cheque" };
  const before = (await me.ok.get("/finance/summary")).projects.find((row) => row.projectId === "prj-cumilla");
  const made = await me.ok.post("/investments", body);
  assert.match(made.number, /^INV-\d{4}$/);
  near((await me.ok.get("/finance/summary")).projects.find((row) => row.projectId === "prj-cumilla").available, before.available + 50000.5);
  assert.equal((await me.ok.put(`/investments/${made.id}`, { ...body, amount: 60000 })).amount, 60000);
  for (const extra of [{ amount: 0 }, { purpose: "fun" }, { method: "Card" }, { source: "" }]) refused(await me.post("/investments", { ...body, ...extra }), 400);
  await me.ok.delete(`/investments/${made.id}`);
  refused(await me.delete(`/investments/${made.id}`), 404);
});

test("lists search, filter, sort and page", async () => {
  const me = await as("admin");
  const all = [];
  for (let page = 1; ; page++) {
    const result = await me.get(`/expenses?pageSize=50&page=${page}&sort=amount`);
    all.push(...result.data);
    if (page >= result.meta.pages) {
      assert.equal(result.meta.total, all.length);
      break;
    }
  }
  assert.equal(new Set(all.map((row) => row.id)).size, all.length);
  assert.ok(all.every((row, index) => !index || all[index - 1].amount <= row.amount));
  const count = async (query) => (await me.get(`/expenses?${query}`)).meta.total;
  assert.equal(await count("status=unpaid"), all.filter((row) => row.status === "unpaid").length);
  assert.equal(await count("overdue=true"), all.filter((row) => row.due > 0 && row.dueDate && row.dueDate < today).length);
  assert.equal(await count("payeeType=supplier&projectId=prj-cumilla"), all.filter((row) => row.payeeType === "supplier" && row.projectId === "prj-cumilla").length);
  assert.equal(await count(`from=2026-06-01&to=2026-08-31`), all.filter((row) => row.date >= "2026-06-01" && row.date <= "2026-08-31").length);
  assert.ok((await count("search=cement")) > 0);
  assert.equal(await count("search=%25"), all.filter((row) => row.title.includes("%")).length);
  assert.equal((await me.ok.get("/suppliers?search=%25")).length, 0);
  assert.equal(await count("search=%27%3B%20DROP%20TABLE"), 0);
  refused(await me.get("/expenses?pageSize=5000"), 400);
  refused(await me.get("/expenses?page=0"), 400);
  refused(await me.get("/expenses?sort=amount;drop"), 400);
  refused(await me.get("/expenses?status=lost"), 400);
});

test("the cash book balances", async () => {
  const me = await as("accountant");
  const first = await me.get("/finance/ledger?pageSize=200&sort=date");
  const rows = [...first.data];
  for (let page = 2; page <= first.meta.pages; page++) rows.push(...(await me.ok.get(`/finance/ledger?pageSize=200&sort=date&page=${page}`)));
  let balance = 0;
  for (const row of rows) near((balance += row.credit - row.debit), row.balance, row.number);
  const { totals } = await me.ok.get("/finance/summary");
  near(balance, totals.available);
  near(sum(rows, (row) => row.debit), totals.paid);
  const part = await me.get("/finance/ledger?from=2026-07-01&to=2026-09-30&projectId=prj-cumilla&pageSize=200&sort=date");
  near(part.summary.opening + part.summary.credit - part.summary.debit, part.summary.closing);
  near(part.data.at(-1).balance, part.summary.closing);
});
