import test from "node:test";
import assert from "node:assert/strict";
import { deductibleTotals, costGroup, netPayments } from "../src/lib/contractorKpis.js";

test("only received deductibles count as Sí, with one negative balance per other claim", () => {
  const base = { rcv: 38000, deductible: 3000, receivedDeductible: null };
  const rows = [base, { ...base, receivedDeductible: 3000 }, { ...base, deductible: 0 }];
  assert.deepEqual(deductibleTotals(rows), { yes: 3000, no: -35000 });
  assert.deepEqual(deductibleTotals([]), { yes: 0, no: 0 });
});
test("free-text cost categories", () => {
  assert.equal(costGroup(" Materiales de techo "), "materials");
  assert.equal(costGroup("MANO DE OBRA"), "labor");
  assert.equal(costGroup("Labor"), "labor");
  assert.equal(costGroup("Otro"), undefined);
});

test("apply depreciation once across periods, separately per claim", () => {
  const payments = [
    { claim_id: "a", status: "deposited", amount: 34000, received_date: "2026-05-01" },
    { claim_id: "a", status: "received", amount: 4000, received_date: "2026-04-01" },
    { claim_id: "a", status: "expected", amount: 6000, received_date: "2026-03-01" },
    { claim_id: "b", status: "received", amount: 700, received_date: "2026-04-02" },
  ];
  const result = netPayments(payments, { a: { depreciation: 6000 } });
  assert.deepEqual(result.map(row => row.net), [0, 700, 32000]);
  assert.equal(result.filter(row => row.claimId === "a").reduce((n, row) => n + row.gross, 0), 38000);
});
