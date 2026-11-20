// Pure request/case checklist rules. Kept free of the SDK so the same logic can
// run in the browser and inside server functions.

// Keeps a case checklist in step with what a client has actually submitted.
export function updatedChecklist(caseRecord, labels, status = "Received") {
  if (!caseRecord) return null;
  const current = caseRecord.checklist || [];
  if (!current.length) return null;

  const checklist = current.map((item) =>
    item.kind === "document" && labels.includes(item.label) && item.status !== status
      ? { ...item, status }
      : item,
  );
  if (JSON.stringify(checklist) === JSON.stringify(current)) return null;

  const received = checklist.filter((item) => item.status === "Received").length;
  return {
    checklist,
    progress: checklist.length ? Math.round((received / checklist.length) * 100) : caseRecord.progress || 0,
    // The lawyer still decides when the case itself is complete.
    status: ["Waiting for Client", "Information Requested"].includes(caseRecord.status)
      ? "Documents Received"
      : caseRecord.status,
  };
}

// Submitted only once every required item has arrived; otherwise partial.
export function requestStatusFromItems(items = []) {
  const required = items.filter((item) => item.required !== false);
  const outstanding = required.filter((item) => !["Received", "Not Applicable"].includes(item.status));
  if (!required.length) return "Sent";
  return outstanding.length ? "Partially Submitted" : "Submitted";
}
