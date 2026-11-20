import { db } from "@/lib/data/client";

// Case checklist rules live in checklistRules.js so server functions can reuse
// them without pulling the browser SDK into a Worker. Re-exported here so every
// existing import of this module keeps working unchanged.
export { updatedChecklist, requestStatusFromItems } from "@/features/cases/lib/checklist-rules";

import { updatedChecklist } from "@/features/cases/lib/checklist-rules";

export async function syncCaseChecklist(caseRecord, labels, status = "Received") {
  const patch = updatedChecklist(caseRecord, labels, status);
  if (!patch) return false;
  await db.cases.update(caseRecord.id, patch);
  return true;
}
