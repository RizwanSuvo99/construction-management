import assert from "node:assert/strict";
import test from "node:test";
import { sweep } from "./sweep.mjs";

test("roles only open what they may", async () => {
  const [manager, accountant, supervisor, viewer] = await Promise.all(["manager", "accountant", "supervisor", "viewer"].map((role) => sweep(role)));
  for (const { allowed } of [manager, accountant, supervisor, viewer]) assert.ok(allowed.includes("/") && allowed.includes("/profile") && !allowed.includes("/users") && !allowed.some((at) => at.startsWith("/settings")), allowed.join());
  assert.ok(!supervisor.allowed.includes("/finance") && accountant.allowed.includes("/finance/ledger"));
  assert.ok(!viewer.allowed.includes("/projects/new"));
});
