import test from "node:test";
import assert from "node:assert/strict";
import { financialReviewForClient } from "../src/lib/financial-review.js";

const financials = [
  {
    client_id: "client-a",
    tax_year: "2025",
    label: "Salary",
    category: "Income",
    amount: 100,
    confirmed: true,
  },
  {
    client_id: "client-a",
    tax_year: "2026",
    label: "Salary",
    category: "Income",
    amount: 125,
    confirmed: false,
  },
  {
    client_id: "client-b",
    tax_year: "2026",
    label: "Salary",
    category: "Income",
    amount: 999,
    confirmed: true,
  },
  {
    client_id: "client-a",
    tax_year: "2024",
    label: "Interest",
    category: "Income",
    amount: 20,
  },
];

test("financial comparisons include only confirmed records for the selected client", () => {
  const review = financialReviewForClient(financials, "client-a");
  assert.deepEqual(review.confirmedRecords, [financials[0]]);
  assert.equal(review.unconfirmedCount, 2);
  assert.equal(
    review.confirmedRecords.some((record) => record.client_id === "client-b"),
    false,
  );
});
