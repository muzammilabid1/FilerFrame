export const REPORT_TYPES = [
  { id: "client-summary", label: "Client Summary", needs: "client" },
  { id: "case-progress", label: "Case Progress Report", needs: "case" },
  { id: "pending-documents", label: "Pending Documents Report", needs: "none" },
  { id: "task-assignment", label: "Task Overview", needs: "none" },
  { id: "tax-summary", label: "Tax Information Summary", needs: "client" },
  { id: "wealth-worksheet", label: "Wealth Reconciliation Worksheet", needs: "client" },
  { id: "notice-summary", label: "FBR Notice Summary", needs: "none" },
  { id: "history-comparison", label: "Tax History Comparison", needs: "client" },
  { id: "accepted-extraction", label: "Accepted Document Extraction Workpaper", needs: "document" },
];
