import test from "node:test";
import assert from "node:assert/strict";
import { preserveReviewedFields } from "../src/features/ai-reader/lib/extraction.js";

test("new extraction values preserve previously reviewed decisions", () => {
  const previous = [
    {
      label: "Gross Salary",
      value: "PKR 4,800,000",
      original_value: "PKR 4,800,000",
      corrected_value: "PKR 4,850,000",
      status: "Corrected",
      reviewed_by: "Reviewer",
      reviewed_at: "2026-11-16T12:00:00.000Z",
    },
    { label: "Tax Deducted", value: "PKR 510,000", status: "Pending" },
  ];
  const next = [
    { label: "Gross Salary", value: "PKR 9,000,000", status: "Pending" },
    { label: "Tax Deducted", value: "", status: "Pending" },
  ];

  const merged = preserveReviewedFields(next, previous);
  assert.equal(merged[0].corrected_value, "PKR 4,850,000");
  assert.equal(merged[0].original_value, "PKR 4,800,000");
  assert.equal(merged[1].value, "");
});

test("reviewed fields omitted by a later extraction are retained", () => {
  const reviewed = { label: "Employer Name", value: "Example Limited", status: "Approved" };
  assert.deepEqual(preserveReviewedFields([], [reviewed]), [reviewed]);
});
