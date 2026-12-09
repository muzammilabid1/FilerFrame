// Rules for the manual Reminder Queue. Everything is derived from saved
// records, so the same rules can later be driven by a scheduler or the WhatsApp
// Business API without changing what a reminder means.
import { daysUntil, todayISO } from "../../../lib/format.js";

// Only requests that are actually with the client are chased.
export const OPEN_REQUEST_STATUSES = [
  "Sent",
  "Ready to Send",
  "Awaiting Client",
  "Partially Submitted",
  "Submitted",
  "Under Review",
];

const PENDING_ITEM_STATUSES = ["Requested", "Replacement Required"];

export const MILESTONES = [
  { key: "week", label: "7 days before" },
  { key: "three", label: "3 days before" },
  { key: "day", label: "1 day before" },
  { key: "due", label: "On the deadline" },
  { key: "overdue", label: "After the deadline" },
];

// Which reminder milestone a requirement is currently in. Anything further than a
// week away is not chased yet, and a missing deadline is never guessed.
export const occurrenceFor = (days) => {
  if (days === null || days === undefined) return "none";
  if (days > 7) return null;
  if (days > 3) return "week";
  if (days > 1) return "three";
  if (days > 0) return "day";
  if (days === 0) return "due";
  return "overdue";
};

export const milestoneLabel = (occurrence) =>
  MILESTONES.find((milestone) => milestone.key === occurrence)?.label || "No deadline set";

const shiftDate = (value, days) => {
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export const nextReminderInfo = (days, dueDate) => {
  if (days === null || !dueDate) return null;
  if (days > 7) return { date: shiftDate(dueDate, -7), label: "7 days before the deadline" };
  if (days > 3) return { date: shiftDate(dueDate, -3), label: "3 days before the deadline" };
  if (days > 1) return { date: shiftDate(dueDate, -1), label: "1 day before the deadline" };
  if (days === 1) return { date: dueDate, label: "On the deadline" };
  if (days === 0) return { date: shiftDate(dueDate, 1), label: "Tomorrow, if still open" };
  return { date: shiftDate(todayISO(), 1), label: "Tomorrow, if still overdue" };
};

const latest = (logs) =>
  logs.reduce((newest, log) => {
    if (!newest) return log;
    return new Date(log.occurred_at || log.created_date || 0) >
      new Date(newest.occurred_at || newest.created_date || 0)
      ? log
      : newest;
  }, null);

const daysLabel = (days) => {
  if (days === null) return "No deadline";
  if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue`;
  if (days === 0) return "Due today";
  return `${days} day${days === 1 ? "" : "s"} left`;
};

const statusFor = (days) => {
  if (days === null) return "No deadline";
  if (days < 0) return "Overdue";
  if (days === 0) return "Due today";
  if (days <= 7) return "Upcoming";
  return "Not yet due";
};

export function buildReminderQueue({
  requests = [],
  deadlines = [],
  notices = [],
  cases = [],
  logs = [],
} = {}) {
  const raw = [];

  // 1. Client document requirements that are still outstanding.
  requests.forEach((request) => {
    if (!OPEN_REQUEST_STATUSES.includes(request.status)) return;
    (request.items || []).forEach((item, index) => {
      raw.push({
        key: `document:${request.id}:${index}`,
        kind: "Client document",
        clientId: request.client_id,
        clientName: request.client_name || "Client",
        caseId: request.case_id,
        caseTitle: request.case_title || "",
        label: item.label,
        dueDate: request.due_date || "",
        requestId: request.id,
        complete: ["Received", "Not Applicable"].includes(item.status),
      });
    });
  });

  // 2. Client deadlines entered on the compliance calendar. Internal employee
  //    tasks and statutory dates are deliberately not chased here.
  deadlines.forEach((deadline) => {
    if (deadline.category !== "Client Deadline" || !deadline.client_id) return;
    raw.push({
      key: `deadline:${deadline.id}`,
      kind: "Client deadline",
      clientId: deadline.client_id,
      clientName: deadline.client_name || "Client",
      caseId: deadline.case_id,
      caseTitle: deadline.case_title || "",
      label: deadline.title,
      dueDate: deadline.date || "",
      complete: false,
    });
  });

  // Case due dates are internal milestones. They are tracked here without
  // suggesting that the client has an outstanding action to complete.
  cases.forEach((caseRecord) => {
    if (!caseRecord.due_date || caseRecord.status === "Completed") return;
    raw.push({
      key: `case:${caseRecord.id}:${caseRecord.due_date}`,
      kind: "Tax case deadline",
      clientId: caseRecord.client_id,
      clientName: caseRecord.client_name || "Client",
      caseId: caseRecord.id,
      caseTitle: caseRecord.title || caseRecord.case_id || "",
      label: "Tax case due date",
      dueDate: caseRecord.due_date,
      complete: false,
    });
  });

  // 3. Official notice responses still inside the firm.
  notices.forEach((notice) => {
    if (["Closed", "Submitted Externally"].includes(notice.status) || !notice.response_deadline) return;
    raw.push({
      key: `notice:${notice.id}`,
      kind: "Notice response",
      clientId: notice.client_id,
      clientName: notice.client_name || "Client",
      caseId: notice.case_id,
      caseTitle: notice.notice_type,
      label: `Response to ${notice.notice_type}`,
      dueDate: notice.response_deadline,
      complete: false,
    });
  });

  return raw
    .map((entry) => {
      const days = daysUntil(entry.dueDate);
      const occurrence = occurrenceFor(days);
      const occurrenceId = occurrence === "overdue" ? `overdue:${todayISO()}` : occurrence;
      const nextReminder = nextReminderInfo(days, entry.dueDate);
      const history = logs
        .filter((log) => log.reminder_key === entry.key)
        .sort(
          (a, b) => new Date(b.occurred_at || b.created_date) - new Date(a.occurred_at || a.created_date),
        );
      const reversedContactIds = new Set(
        history
          .filter((log) => log.action === "Contact log undone")
          .map((log) => log.note?.match(/^Reverses reminder log: (.+)$/)?.[1])
          .filter(Boolean),
      );
      const current = history.filter((log) => {
        if (log.occurrence === occurrenceId) return true;
        if (log.occurrence !== occurrence) return false;
        if (occurrence !== "overdue") return true;
        const loggedOn = (log.occurred_at || log.created_date || "").slice(0, 10);
        return loggedOn === todayISO();
      });
      const isActiveContact = (log) =>
        ["Contact logged", "Follow-up logged"].includes(log.action) && !reversedContactIds.has(log.id);
      const contacts = history.filter(isActiveContact);
      const lastContact = latest(contacts);
      // A contact or snooze quiets this occurrence; older dismiss/postpone logs stay compatible.
      const silenced = current.some(
        (log) =>
          isActiveContact(log) || ["Snoozed", "Dismissed", "Postponed", "Completed"].includes(log.action),
      );

      return {
        ...entry,
        days,
        daysLabel: entry.complete ? "Received" : daysLabel(days),
        occurrence,
        occurrenceId,
        milestone: milestoneLabel(occurrence),
        nextReminder,
        status: entry.complete ? "Completed" : statusFor(days),
        lastContact: lastContact?.occurred_at || lastContact?.created_date || "",
        lastContactLog: lastContact,
        silenced,
        eligible: !entry.complete && occurrence !== null && !silenced,
      };
    })
    .sort((a, b) => {
      if (a.complete !== b.complete) return a.complete ? 1 : -1;
      const av = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const bv = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return av - bv;
    });
}

export const QUEUE_FILTERS = [
  { id: "actionable", label: "Action needed" },
  { id: "today", label: "Due today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "overdue", label: "Overdue" },
  { id: "followed", label: "Contact logged" },
  { id: "completed", label: "Already completed" },
];

export const matchesQueueFilter = (item, filter) => {
  switch (filter) {
    case "today":
      return !item.complete && item.status === "Due today";
    case "upcoming":
      return !item.complete && item.status === "Upcoming";
    case "overdue":
      return !item.complete && item.status === "Overdue";
    case "followed":
      return !!item.lastContact;
    case "completed":
      return item.complete;
    default:
      return item.eligible;
  }
};
