import test from "node:test";
import assert from "node:assert/strict";
import {
  firstOpenRequest,
  outstandingRequestItems,
  requestsForCase,
} from "../src/features/communication/lib/case-request.js";

const requests = [
  {
    id: "wrong-case",
    client_id: "client-a",
    case_id: "case-b",
    status: "Sent",
    created_date: "2026-12-02T00:00:00.000Z",
    items: [{ label: "Business ledger", status: "Requested" }],
  },
  {
    id: "closed-case",
    client_id: "client-a",
    case_id: "case-a",
    status: "Submitted",
    created_date: "2026-12-01T00:00:00.000Z",
  },
  {
    id: "open-case",
    client_id: "client-a",
    case_id: "case-a",
    status: "Partially Submitted",
    created_date: "2026-11-30T00:00:00.000Z",
    items: [
      { label: "Salary certificate", status: "Replacement Required" },
      { label: "ID copy", status: "Received" },
      { label: "Bank statement", status: "Not Applicable" },
    ],
  },
  {
    id: "other-client",
    client_id: "client-b",
    case_id: "case-a",
    status: "Sent",
    created_date: "2026-12-03T00:00:00.000Z",
  },
];

test("case communication selects requests for the chosen client and case", () => {
  const matches = requestsForCase(requests, "client-a", "case-a");
  assert.deepEqual(
    matches.map((request) => request.id),
    ["closed-case", "open-case"],
  );
  assert.equal(firstOpenRequest(matches)?.id, "open-case");
  assert.deepEqual(outstandingRequestItems(firstOpenRequest(matches)), ["Salary certificate"]);
});

test("unlinked requests are only selected when no case is selected", () => {
  const unlinked = { client_id: "client-a", case_id: null, status: "Sent" };
  assert.deepEqual(requestsForCase([unlinked], "client-a", "case-a"), []);
  assert.deepEqual(requestsForCase([unlinked], "client-a", ""), [unlinked]);
});
