import assert from "node:assert/strict";
import test from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { createXlsxBytes } from "../src/features/reports/lib/download-xlsx.js";

test("accepted extraction workpaper creates an Excel workbook with values and audit sheets", () => {
  const bytes = createXlsxBytes({
    workbookSheets: [
      {
        name: "Accepted values",
        rows: [
          ["Field", "Value"],
          ["Tax Year", "2026"],
        ],
      },
      {
        name: "Review audit",
        rows: [
          ["Field", "Decision"],
          ["Tax Year", "Approved"],
        ],
      },
    ],
    sections: [],
  });
  const files = unzipSync(bytes);
  const workbook = strFromU8(files["xl/workbook.xml"]);
  const valuesSheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  const auditSheet = strFromU8(files["xl/worksheets/sheet2.xml"]);

  assert.match(workbook, /Accepted values/);
  assert.match(workbook, /Review audit/);
  assert.match(valuesSheet, /Tax Year/);
  assert.match(valuesSheet, /2026/);
  assert.match(auditSheet, /Approved/);
});

test("Excel inline strings escape XML and do not create formulas", () => {
  const bytes = createXlsxBytes({
    workbookSheets: [
      {
        name: "Workpaper",
        rows: [
          ["Field", "Value"],
          ["Narration", "<income & bonus>"],
          ["Text", "=1+1"],
        ],
      },
    ],
    sections: [],
  });
  const files = unzipSync(bytes);
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);

  assert.match(sheet, /&lt;income &amp; bonus&gt;/);
  assert.match(sheet, /t="inlineStr"><is><t xml:space="preserve">=1\+1/);
  assert.doesNotMatch(sheet, /<f>/);
});
