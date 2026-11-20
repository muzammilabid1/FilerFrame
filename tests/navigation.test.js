import test from "node:test";
import assert from "node:assert/strict";
import { buildHref } from "../src/lib/navigation.js";
import { toReviewFields, canAccept } from "../src/features/ai-reader/lib/extraction.js";
import { normalizeWhatsAppNumber } from "../src/features/communication/lib/whatsapp.js";
import { buildCalendarEntries } from "../src/features/calendar/lib/calendar-events.js";
import { buildReminderQueue } from "../src/features/reminders/lib/reminders.js";

test("dynamic links encode record identifiers and retain auth return paths", () => {
  assert.equal(buildHref("/clients/$clientId", { clientId: "a/b?" }), "/clients/a%2Fb%3F");
  assert.equal(
    buildHref("/login", {}, { returnTo: "/cases/a?tab=docs" }),
    "/login?returnTo=%2Fcases%2Fa%3Ftab%3Ddocs",
  );
  assert.throws(() => buildHref("/cases/$caseId"), /Missing route parameter/);
});

test("WhatsApp links normalize common Pakistan phone number formats", () => {
  assert.equal(normalizeWhatsAppNumber("0300 1234567"), "923001234567");
  assert.equal(normalizeWhatsAppNumber("3001234567"), "923001234567");
  assert.equal(normalizeWhatsAppNumber("+92 300 1234567"), "923001234567");
  assert.equal(normalizeWhatsAppNumber("+92 0300 1234567"), "923001234567");
  assert.equal(normalizeWhatsAppNumber("0092 300 1234567"), "923001234567");
  assert.equal(normalizeWhatsAppNumber("123"), "");
});

test("calendar case due dates follow the case record without creating duplicate deadlines", () => {
  const deadlines = [{ id: "manual-1", date: "2026-12-01", title: "Office deadline" }];
  const original = buildCalendarEntries({
    deadlines,
    cases: [{ id: "case-1", title: "Income tax return", client_id: "client-1", due_date: "2026-12-10" }],
  });
  const updated = buildCalendarEntries({
    deadlines,
    cases: [{ id: "case-1", title: "Income tax return", client_id: "client-1", due_date: "2026-12-12" }],
  });

  assert.equal(original.length, 2);
  assert.equal(original.find((entry) => entry.source === "case").date, "2026-12-10");
  assert.equal(updated.find((entry) => entry.source === "case").date, "2026-12-12");
  assert.equal(updated[0].id, "manual-1");
});

test("open case due dates enter the internal reminder queue; completed cases do not", () => {
  const queue = buildReminderQueue({
    cases: [
      {
        id: "open-case",
        title: "Open tax case",
        client_id: "client-1",
        client_name: "Client One",
        due_date: "2099-12-31",
        status: "In Progress",
      },
      { id: "closed-case", due_date: "2099-12-31", status: "Completed" },
    ],
  });

  assert.equal(queue.length, 1);
  assert.equal(queue[0].kind, "Tax case deadline");
  assert.equal(queue[0].caseId, "open-case");
  assert.match(queue[0].key, /2099-12-31/);
});

test("missing required extraction fields stay unresolved rather than becoming zero", () => {
  const fields = toReviewFields(
    [{ label: "Income Tax Deducted", value: "PKR 100", confidence: "High" }],
    "Salary Certificate",
  );
  assert.equal(fields.find((field) => field.label === "Tax Deducted").value, "PKR 100");
  assert.equal(fields.find((field) => field.label === "Tax Year").value, "");
  assert.equal(canAccept(fields), false);
});

test("dynamic document extraction uses labels returned from the file without adding guessed labels", () => {
  const fields = toReviewFields(
    [
      { label: "Deductee CNIC", value: "35202-1234567-1", confidence: "High", source_page: "1" },
      { label: "Tax deposited", value: "Rs. 18,500", confidence: "Medium", source_page: "1" },
    ],
    "Salary Certificate",
    { dynamic: true },
  );
  assert.deepEqual(
    fields.map((field) => field.label),
    ["Deductee CNIC", "Tax deposited"],
  );
  assert.ok(fields.every((field) => field.required));
  assert.equal(fields.find((field) => field.label === "Tax deposited").value, "Rs. 18,500");
  assert.equal(canAccept(fields), false);
  assert.deepEqual(toReviewFields([], "Salary Certificate", { dynamic: true }), []);
});
