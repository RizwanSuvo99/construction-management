import assert from "node:assert/strict";
import test from "node:test";
import { PAGES, sweep } from "./sweep.mjs";

test("every page opens for a Super Admin, and reports are listed", async () => {
  const results = await Promise.all([0, 1, 2].map((part) => sweep("admin", undefined, part, 3)));
  const allowed = results.flatMap((result) => result.allowed);
  const [{ reports }] = results;
  assert.deepEqual(PAGES.filter((at) => !allowed.includes(at)), []);
  assert.equal(reports.length, 10);
});
