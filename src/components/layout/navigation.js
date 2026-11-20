export const NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ to: "/", label: "Dashboard", icon: "LayoutDashboard" }],
  },
  {
    label: "Practice",
    items: [
      { to: "/clients", label: "Clients", icon: "Users" },
      { to: "/cases", label: "Tax Cases", icon: "Briefcase" },
      { to: "/notices", label: "FBR Notices", icon: "FileWarning" },
      { to: "/calendar", label: "Compliance Calendar", icon: "CalendarDays" },
    ],
  },
  {
    label: "Workflow",
    items: [
      { to: "/tasks", label: "Tasks", icon: "SquareCheck" },
      { to: "/documents", label: "Documents", icon: "FolderOpen" },
      { to: "/requests", label: "Document Requests", icon: "Inbox" },
      { to: "/reminders", label: "Reminder Queue", icon: "Bell" },
      { to: "/communication", label: "Communication Center", icon: "MessageSquare" },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { to: "/ai-reader", label: "AI Document Reader", icon: "ScanText" },
      { to: "/wealth", label: "Wealth Reconciliation", icon: "Scale" },
      { to: "/tax-history", label: "Client Tax History", icon: "History" },
      { to: "/reports", label: "Reports & Workpapers", icon: "ChartColumn" },
    ],
  },
  {
    label: "Workspace",
    items: [{ to: "/settings", label: "Practice settings", icon: "Settings" }],
  },
];
