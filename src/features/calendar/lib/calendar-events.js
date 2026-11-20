export function buildCalendarEntries({ deadlines = [], cases = [] } = {}) {
  const caseDueDates = cases
    .filter((caseRecord) => caseRecord.due_date)
    .map((caseRecord) => ({
      id: `case-due:${caseRecord.id}`,
      source: "case",
      caseId: caseRecord.id,
      caseStatus: caseRecord.status,
      title: caseRecord.title || caseRecord.case_id || "Tax case deadline",
      category: "Client Deadline",
      date: caseRecord.due_date,
      client_id: caseRecord.client_id,
      client_name: caseRecord.client_name || "Client",
    }));

  return [...deadlines, ...caseDueDates];
}
