import test from "node:test";
import assert from "node:assert/strict";
import { toReviewFields } from "../src/features/ai-reader/lib/extraction.js";

test("dynamic extraction keeps taxpayer, firm, and business labels distinct", () => {
  const fields = toReviewFields(
    [
      { label: "Firm Name", value: "Meridian Tax Chambers", confidence: "High" },
      { label: "TAXPAYER NAME", value: "Hassan Zubair", confidence: "High" },
      { label: "Business / Trade Name", value: "Maplepoint Traders", confidence: "High" },
    ],
    "Income Tax & Wealth Working Paper",
    { dynamic: true },
  );

  assert.deepEqual(
    fields.map(({ label, value }) => [label, value]),
    [
      ["Firm Name", "Meridian Tax Chambers"],
      ["TAXPAYER NAME", "Hassan Zubair"],
      ["Business / Trade Name", "Maplepoint Traders"],
    ],
  );
});

test("dynamic extraction preserves more than 40 values from a multi-section workpaper", () => {
  const rawFields = Array.from({ length: 68 }, (_, index) => ({
    label: `Printed field ${index + 1}`,
    value: String(index + 1),
    confidence: "High",
    source_page: "1",
  }));

  const fields = toReviewFields(rawFields, "Income Tax & Wealth Working Paper", { dynamic: true });

  assert.equal(fields.length, 68);
  assert.equal(fields.at(-1).label, "Printed field 68");
});
