import { daysUntil, todayISO } from "@/lib/format";
import { ApiError } from "@/lib/server/entity-service";
import { store } from "@/lib/server/store";
import {
  activityLogTable,
  clientTable,
  communicationLogTable,
  deadlineTable,
  docRequestTable,
  fbrNoticeTable,
  reminderLogTable,
  taxCaseTable,
  userTable,
} from "@/lib/server/schema";

const OPEN_REQUEST_STATUSES = [
  "Sent",
  "Ready to Send",
  "Awaiting Client",
  "Partially Submitted",
  "Submitted",
  "Under Review",
];
const CONTACT_ACTIONS = ["Contact logged", "Follow-up logged"];
const SILENCING_ACTIONS = [...CONTACT_ACTIONS, "Snoozed", "Dismissed", "Postponed", "Completed"];

type StoreLike = typeof store;
type ReminderContactInput = {
  reminderKey: string;
  occurrence: string;
  channel: string;
  messageType: string;
  language: string;
  message: string;
};

function dateOnly(value: unknown) {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function dateValue(value: string) {
  return value ? new Date(`${value.slice(0, 10)}T00:00:00.000Z`) : null;
}

function reminderOccurrence(days: number | null) {
  if (days === null) return "none";
  if (days > 7) return null;
  if (days > 3) return "week";
  if (days > 1) return "three";
  if (days > 0) return "day";
  if (days === 0) return "due";
  return `overdue:${todayISO()}`;
}

async function clientName(transaction: StoreLike, workspaceId: string, clientId?: string | null) {
  if (!clientId)
    throw new ApiError("This reminder is missing its client. Refresh the page and try again.", 409);
  const client = await transaction.selectOne(clientTable, {
    where: { id: clientId, workspace_id: workspaceId },
    select: { id: true, name: true },
  });
  if (!client)
    throw new ApiError("The client could not be found in this practice. Refresh and try again.", 404);
  return client.name || "Client";
}

async function validateCaseLink(
  transaction: StoreLike,
  workspaceId: string,
  caseId: string | null | undefined,
  clientId: string,
) {
  if (!caseId) return null;
  const linkedCase = await transaction.selectOne(taxCaseTable, {
    where: { id: caseId, workspace_id: workspaceId },
    select: { id: true, client_id: true },
  });
  if (!linkedCase || linkedCase.client_id !== clientId) {
    throw new ApiError(
      "The reminder's linked case is unavailable in this practice. Refresh and try again.",
      409,
    );
  }
  return linkedCase.id;
}

async function resolveReminder(transaction: StoreLike, workspaceId: string, reminderKey: string) {
  const document = reminderKey.match(/^document:([^:]+):(\d+)$/);
  if (document) {
    const request = await transaction.selectOne(docRequestTable, {
      where: { id: document[1], workspace_id: workspaceId },
    });
    const index = Number(document[2]);
    const item = Array.isArray(request?.items) ? request.items[index] : null;
    if (!request || !OPEN_REQUEST_STATUSES.includes(request.status || "") || !item) {
      throw new ApiError(
        "This document reminder is no longer available. Refresh the page and try again.",
        409,
      );
    }
    if (["Received", "Not Applicable"].includes(item.status)) {
      throw new ApiError("This document has already been received or marked not applicable.", 409);
    }
    const name = await clientName(transaction, workspaceId, request.client_id);
    const linkedCaseId = await validateCaseLink(transaction, workspaceId, request.case_id, request.client_id);
    return {
      reminder_key: reminderKey,
      client_id: request.client_id,
      client_name: name,
      case_id: linkedCaseId,
      request_id: request.id,
      item_label: String(item.label || "Requested document"),
      due_date: dateOnly(request.due_date),
      entity_type: "request",
      entity_id: request.id,
    };
  }

  const deadline = reminderKey.match(/^deadline:([^:]+)$/);
  if (deadline) {
    const record = await transaction.selectOne(deadlineTable, {
      where: { id: deadline[1], workspace_id: workspaceId },
    });
    if (!record || record.category !== "Client Deadline" || !record.client_id) {
      throw new ApiError("This client deadline is no longer available. Refresh the page and try again.", 409);
    }
    const name = await clientName(transaction, workspaceId, record.client_id);
    const linkedCaseId = await validateCaseLink(transaction, workspaceId, record.case_id, record.client_id);
    return {
      reminder_key: reminderKey,
      client_id: record.client_id,
      client_name: name,
      case_id: linkedCaseId,
      request_id: null,
      item_label: String(record.title || "Client deadline"),
      due_date: dateOnly(record.date),
      entity_type: "deadline",
      entity_id: record.id,
    };
  }

  const caseMatch = reminderKey.match(/^case:([^:]+):(.+)$/);
  if (caseMatch) {
    const record = await transaction.selectOne(taxCaseTable, {
      where: { id: caseMatch[1], workspace_id: workspaceId },
    });
    if (
      !record ||
      record.status === "Completed" ||
      !record.due_date ||
      dateOnly(record.due_date) !== dateOnly(caseMatch[2])
    ) {
      throw new ApiError("This case deadline has changed. Refresh the page and try again.", 409);
    }
    const name = await clientName(transaction, workspaceId, record.client_id);
    return {
      reminder_key: reminderKey,
      client_id: record.client_id,
      client_name: name,
      case_id: record.id,
      request_id: null,
      item_label: "Tax case due date",
      due_date: dateOnly(record.due_date),
      entity_type: "case",
      entity_id: record.id,
    };
  }

  const notice = reminderKey.match(/^notice:([^:]+)$/);
  if (notice) {
    const record = await transaction.selectOne(fbrNoticeTable, {
      where: { id: notice[1], workspace_id: workspaceId },
    });
    if (!record || ["Closed", "Submitted Externally"].includes(record.status) || !record.response_deadline) {
      throw new ApiError("This notice response reminder is no longer available.", 409);
    }
    const name = await clientName(transaction, workspaceId, record.client_id);
    const linkedCaseId = await validateCaseLink(transaction, workspaceId, record.case_id, record.client_id);
    return {
      reminder_key: reminderKey,
      client_id: record.client_id,
      client_name: name,
      case_id: linkedCaseId,
      request_id: null,
      item_label: `Response to ${record.notice_type}`,
      due_date: dateOnly(record.response_deadline),
      entity_type: "notice",
      entity_id: record.id,
    };
  }

  throw new ApiError("Choose a valid reminder before logging this contact.", 400);
}

async function activity(
  transaction: StoreLike,
  workspaceId: string,
  userId: string,
  reminder: Record<string, any>,
  action: string,
) {
  const user = await transaction.selectOne(userTable, {
    where: { id: userId },
    select: { name: true, email: true },
  });
  await transaction.insertOne(activityLogTable, {
    workspace_id: workspaceId,
    actor: user?.name || user?.email || "Practice user",
    action,
    detail: `${reminder.client_name} · ${reminder.item_label}`,
    entity_type: reminder.entity_type,
    entity_id: reminder.entity_id,
    client_id: reminder.client_id,
    client_name: reminder.client_name,
    case_id: reminder.case_id,
    occurred_at: new Date(),
  });
}

function referenceId(note: unknown) {
  return typeof note === "string" ? note.match(/^Reverses reminder log: ([^;]+)/)?.[1] : undefined;
}

function oldCommunicationCorrection(message: unknown, id: string) {
  return (
    typeof message === "string" &&
    message === `Correction: contact entry ${id} was logged by mistake and has been undone.`
  );
}

function publicCommunication(entry: Record<string, any>) {
  const { workspace_id: _workspaceId, reverses_id: _reversesId, ...safeEntry } = entry;
  return safeEntry;
}

function publicReminderLog(entry: Record<string, any>) {
  const {
    workspace_id: _workspaceId,
    communication_log_id: _communicationLogId,
    reverses_id: _reversesId,
    ...safeEntry
  } = entry;
  return safeEntry;
}

async function wasReminderContactUndone(transaction: StoreLike, workspaceId: string, original: any) {
  const direct = await transaction.selectOne(reminderLogTable, {
    where: { workspace_id: workspaceId, reverses_id: original.id },
    select: { id: true },
  });
  if (direct) return true;
  const corrections = await transaction.selectMany(reminderLogTable, {
    where: { workspace_id: workspaceId, reminder_key: original.reminder_key, action: "Contact log undone" },
  });
  return corrections.some((entry) => referenceId(entry.note) === original.id);
}

async function wasCommunicationContactUndone(transaction: StoreLike, workspaceId: string, original: any) {
  const direct = await transaction.selectOne(communicationLogTable, {
    where: { workspace_id: workspaceId, reverses_id: original.id },
    select: { id: true },
  });
  if (direct) return true;
  const corrections = await transaction.selectMany(communicationLogTable, {
    where: {
      workspace_id: workspaceId,
      client_id: original.client_id,
      status: "Contact log undone",
    },
  });
  return corrections.some((entry) => oldCommunicationCorrection(entry.message, original.id));
}

export async function logReminderContact(workspaceId: string, userId: string, input: ReminderContactInput) {
  return store.transaction(async (transaction) => {
    const reminder = await resolveReminder(transaction, workspaceId, input.reminderKey);
    const occurrence = reminderOccurrence(daysUntil(reminder.due_date));
    if (!occurrence || occurrence !== input.occurrence) {
      throw new ApiError("This reminder stage has changed. Refresh the page before logging contact.", 409);
    }

    const history = await transaction.selectMany(reminderLogTable, {
      where: { workspace_id: workspaceId, reminder_key: input.reminderKey },
    });
    const reversedIds = new Set(
      history
        .filter((entry) => entry.action === "Contact log undone")
        .map((entry) => entry.reverses_id || referenceId(entry.note))
        .filter(Boolean),
    );
    const silenced = history.some(
      (entry) =>
        entry.occurrence === input.occurrence &&
        SILENCING_ACTIONS.includes(entry.action) &&
        !(CONTACT_ACTIONS.includes(entry.action) && reversedIds.has(entry.id)),
    );
    if (silenced)
      throw new ApiError(
        "This reminder was already handled. Refresh the page to see its current status.",
        409,
      );

    const now = new Date();
    const actor = await transaction.selectOne(userTable, {
      where: { id: userId },
      select: { name: true, email: true },
    });
    const communication = await transaction.insertOne(communicationLogTable, {
      workspace_id: workspaceId,
      client_id: reminder.client_id,
      client_name: reminder.client_name,
      case_id: reminder.case_id,
      channel: input.channel,
      message_type: input.messageType,
      language: input.language,
      message: input.message,
      logged_by: actor?.name || actor?.email || "Practice user",
      status: "Contact logged",
      follow_up: true,
    });
    const reminderLog = await transaction.insertOne(reminderLogTable, {
      workspace_id: workspaceId,
      reminder_key: reminder.reminder_key,
      occurrence: input.occurrence,
      action: "Contact logged",
      client_id: reminder.client_id,
      client_name: reminder.client_name,
      case_id: reminder.case_id,
      request_id: reminder.request_id,
      communication_log_id: communication.id,
      item_label: reminder.item_label,
      due_date: dateValue(reminder.due_date),
      note: "Client contact recorded; reply and completion are not confirmed.",
      actor: actor?.name || actor?.email || "Practice user",
      occurred_at: now,
    });
    await activity(transaction, workspaceId, userId, reminder, "Client contact recorded for reminder");
    return {
      communication: publicCommunication(communication),
      reminderLog: publicReminderLog(reminderLog),
    };
  });
}

export async function undoReminderContact(
  workspaceId: string,
  userId: string,
  input: { communicationLogId?: string; reminderLogId?: string },
) {
  return store.transaction(async (transaction) => {
    let sourceCommunication: Record<string, any> | null = null;
    let sourceReminder: Record<string, any> | null = null;

    if (input.communicationLogId) {
      sourceCommunication = await transaction.selectOne(communicationLogTable, {
        where: { id: input.communicationLogId, workspace_id: workspaceId },
      });
      if (!sourceCommunication || !CONTACT_ACTIONS.includes(sourceCommunication.status || "")) {
        throw new ApiError("This contact entry cannot be undone.", 404);
      }
      sourceReminder = await transaction.selectOne(reminderLogTable, {
        where: { communication_log_id: sourceCommunication.id, workspace_id: workspaceId },
      });
    } else if (input.reminderLogId) {
      sourceReminder = await transaction.selectOne(reminderLogTable, {
        where: { id: input.reminderLogId, workspace_id: workspaceId },
      });
      if (!sourceReminder || !CONTACT_ACTIONS.includes(sourceReminder.action)) {
        throw new ApiError("This contact entry cannot be undone.", 404);
      }
      if (sourceReminder.communication_log_id) {
        sourceCommunication = await transaction.selectOne(communicationLogTable, {
          where: { id: sourceReminder.communication_log_id, workspace_id: workspaceId },
        });
      }
    } else {
      throw new ApiError("Choose a contact entry to undo.", 400);
    }

    if (
      sourceCommunication &&
      (await wasCommunicationContactUndone(transaction, workspaceId, sourceCommunication))
    ) {
      throw new ApiError("This contact entry has already been undone.", 409);
    }
    if (sourceReminder && (await wasReminderContactUndone(transaction, workspaceId, sourceReminder))) {
      throw new ApiError("This contact entry has already been undone.", 409);
    }

    const clientId = sourceCommunication?.client_id || sourceReminder?.client_id;
    if (!clientId) throw new ApiError("The client for this contact entry is no longer available.", 409);
    const clientLabel =
      sourceCommunication?.client_name ||
      sourceReminder?.client_name ||
      (await clientName(transaction, workspaceId, clientId));
    const user = await transaction.selectOne(userTable, {
      where: { id: userId },
      select: { name: true, email: true },
    });
    const actor = user?.name || user?.email || "Practice user";
    const now = new Date();

    let correctionCommunication: Record<string, any> | null = null;
    if (sourceCommunication) {
      correctionCommunication = await transaction.insertOne(communicationLogTable, {
        workspace_id: workspaceId,
        client_id: sourceCommunication.client_id,
        client_name: sourceCommunication.client_name,
        case_id: sourceCommunication.case_id,
        channel: sourceCommunication.channel || "Manual contact",
        message_type: sourceCommunication.message_type || "Client contact",
        language: sourceCommunication.language || "English",
        message: `Correction: contact entry ${sourceCommunication.id} was logged by mistake and has been undone.`,
        logged_by: actor,
        status: "Contact log undone",
        follow_up: false,
        reverses_id: sourceCommunication.id,
      });
    }

    if (sourceReminder) {
      await transaction.insertOne(reminderLogTable, {
        workspace_id: workspaceId,
        reminder_key: sourceReminder.reminder_key,
        occurrence: sourceReminder.occurrence,
        action: "Contact log undone",
        client_id: sourceReminder.client_id,
        client_name: sourceReminder.client_name,
        case_id: sourceReminder.case_id,
        request_id: sourceReminder.request_id,
        communication_log_id: correctionCommunication?.id || null,
        reverses_id: sourceReminder.id,
        item_label: sourceReminder.item_label,
        due_date: sourceReminder.due_date,
        note: `Reverses reminder log: ${sourceReminder.id}`,
        actor,
        occurred_at: now,
      });
    }

    const activityReminder = sourceReminder
      ? {
          ...sourceReminder,
          entity_type: sourceReminder.request_id ? "request" : sourceReminder.case_id ? "case" : "client",
          entity_id: sourceReminder.request_id || sourceReminder.case_id || clientId,
          item_label: sourceReminder.item_label || "client contact",
          client_name: clientLabel,
        }
      : {
          client_id: clientId,
          client_name: clientLabel,
          case_id: sourceCommunication?.case_id,
          entity_type: "request",
          entity_id: sourceCommunication?.case_id || clientId,
          item_label: "client contact",
        };
    await activity(transaction, workspaceId, userId, activityReminder, "Client contact log corrected");
    return {
      communicationLogId: correctionCommunication?.id || null,
      reminderLogId: sourceReminder?.id || null,
    };
  });
}
