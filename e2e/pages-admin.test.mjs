import assert from "node:assert/strict";
import test from "node:test";
import { PAGES, sweep } from "./sweep.mjs";

test("every page opens for a Super Admin, and reports are listed", async () => {
  const { allowed, reports } = await sweep("admin");
  assert.deepEqual(PAGES.filter((at) => !allowed.includes(at)), []);
  assert.equal(reports.length, 10);
});
