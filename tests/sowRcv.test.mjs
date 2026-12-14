import test from "node:test";
import assert from "node:assert/strict";
import { latestSowAmount } from "../src/lib/sowRcv.js";

test("RCV follows SOW number, including decreases, gaps and zero", () => {
  const sow = (entry_number, amount) => ({ record_type: "sow", entry_number, amount });
  const rows = [sow(1, 14575.83)];
  assert.equal(latestSowAmount(rows), 14575.83);
  rows.unshift(sow(3, 21821.44), sow(2, 18715.86), sow(5, null));
  assert.equal(latestSowAmount(rows), 21821.44);
  assert.equal(latestSowAmount([...rows, sow(4, 10)]), 10);
  assert.equal(latestSowAmount([...rows, sow(4, 0)]), 0);
  assert.equal(latestSowAmount(rows.slice(1)), 18715.86);
});
test("no estimate or supplement fallback", () => {
  assert.equal(latestSowAmount([]), null);
  assert.equal(latestSowAmount(["estimate","supplement"].map(record_type =>
    ({record_type, amount: 23145.86, entry_number: 1}))), null);
});
