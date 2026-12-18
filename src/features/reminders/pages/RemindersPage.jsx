"use client";
import { buildHref } from "@/lib/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Bell, MessageCircle, PhoneCall, Clock, CalendarClock, Info, CircleAlert } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import SectionCard from "@/components/common/SectionCard";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { db, logActivity, useCollection, useInvalidate } from "@/lib/data";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";
import { capitalizeInitial, fmtDate, relative } from "@/lib/format";
import { buildReminderMessage, logCommunication, openWhatsApp } from "@/features/communication/lib/messages";
import { WHATSAPP_NUMBER_HELP } from "@/features/communication/lib/whatsapp";
import { QUEUE_FILTERS, buildReminderQueue, matchesQueueFilter } from "@/features/reminders/lib/reminders";

export default function RemindersPage() {
  const { practiceName, lawyerName } = usePracticeProfile();
  const invalidate = useInvalidate();
  const { data: requests = [] } = useCollection("requests", db.requests);
  const { data: deadlines = [] } = useCollection("deadlines", db.deadlines);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const { data: notices = [] } = useCollection("notices", db.notices);
  const { data: logs = [] } = useCollection(
    "reminders",
    db.reminderLogs,
    {},
    { sort: "-occurred_at", limit: 400 },
  );
  const { data: clients = [] } = useCollection("clients", db.clients);

  const [filter, setFilter] = useState("actionable");
  const [busyKey, setBusyKey] = useState("");

  const queue = useMemo(
    () => buildReminderQueue({ requests, deadlines, notices, cases, logs }),
    [requests, deadlines, notices, cases, logs],
  );
  const visible = queue.filter((item) => matchesQueueFilter(item, filter));

  const counts = {
    overdue: queue.filter((item) => !item.complete && item.status === "Overdue").length,
    today: queue.filter((item) => !item.complete && item.status === "Due today").length,
    upcoming: queue.filter((item) => !item.complete && item.status === "Upcoming").length,
    actionable: queue.filter((item) => item.eligible).length,
  };

  // Record each action against the current reminder stage. Overdue actions are
  // keyed by date, so an overdue item can return the following day.
  const record = async (item, action, note = "") => {
    setBusyKey(item.key);
    try {
      const savedLog = await db.reminderLogs.create({
        reminder_key: item.key,
        occurrence: item.occurrenceId || item.occurrence || "none",
        action,
        client_id: item.clientId,
        client_name: item.clientName,
        case_id: item.caseId || null,
        request_id: item.requestId || null,
        item_label: item.label,
        due_date: item.dueDate || "",
        note,
        actor: lawyerName,
        occurred_at: new Date().toISOString(),
      });
      try {
        await logActivity({
          action: `Reminder ${action.toLowerCase()}`,
          detail: `${item.clientName} · ${item.label}`,
          entity_type: item.kind === "Tax case deadline" ? "case" : "request",
          entity_id: item.kind === "Tax case deadline" ? item.caseId : item.requestId || item.key,
          client_id: item.clientId,
          client_name: item.clientName,
          case_id: item.caseId || null,
        });
      } catch {
        toast.warning("Reminder action saved, but its activity entry could not be recorded.");
      }
      invalidate(["reminders", "activity"]);
      return savedLog;
    } finally {
      setBusyKey("");
    }
  };

  const prepareWhatsApp = async (item) => {
    const client = clients.find((entry) => entry.id === item.clientId);
    const message = buildReminderMessage({
      clientName: item.clientName,
      practiceName,
      label: item.label,
      caseTitle: item.caseTitle,
      dueDate: item.dueDate,
      days: item.days,
    });
    if (!openWhatsApp(client?.whatsapp || client?.phone, message)) {
      toast.error(WHATSAPP_NUMBER_HELP);
      return;
    }
    await logCommunication({
      actor: lawyerName,
      clientId: item.clientId,
      clientName: item.clientName,
      caseId: item.caseId || "",
      messageType: "Deadline reminder",
      message,
      status: "WhatsApp opened",
    });
    await record(item, "WhatsApp opened", `Milestone: ${item.milestone}`);
    toast.success("WhatsApp opened with a prepared reminder. Nothing is sent automatically.");
  };

  const snooze = async (item) => {
    if (!item.nextReminder?.date) return;
    await record(
      item,
      "Snoozed",
      `Hidden until ${item.nextReminder.label} (${fmtDate(item.nextReminder.date)})`,
    );
    toast.success(`Reminder hidden until ${fmtDate(item.nextReminder.date)}`);
  };

  const logContact = async (item) => {
    setBusyKey(item.key);
    try {
      const { reminderLog } = await db.reminderContacts.log({
        reminderKey: item.key,
        occurrence: item.occurrenceId || item.occurrence || "none",
        channel: "Manual contact",
        messageType: "Reminder follow-up",
        language: "English",
        message: `Contact logged for reminder: ${item.label}. This records outreach only; a client reply is not confirmed.`,
      });
      invalidate(["reminders", "messages", "activity"]);
      toast.success("Contact recorded in the reminder and communication histories", {
        duration: 12000,
        action: {
          label: "Undo",
          onClick: () => void undoContact(item, reminderLog),
        },
      });
    } catch (error) {
      toast.error(error.message || "Could not record contact. Refresh and try again.");
    } finally {
      setBusyKey("");
    }
  };

  const undoContact = async (item, contactLog) => {
    if (!contactLog?.id) return;
    setBusyKey(item.key);
    try {
      await db.reminderContacts.undo({ reminderLogId: contactLog.id });
      invalidate(["reminders", "messages", "activity"]);
      toast.success("Contact entry undone; the correction is saved in the history");
    } catch {
      toast.error("Could not undo this contact entry. Please try again.");
    } finally {
      setBusyKey("");
    }
  };

  return (
    <div>
      <PageHeader
        meta="Manual reminders"
        title="Reminder Queue"
        description="Client follow-ups, case due dates and notice responses in one queue. WhatsApp drafts are manual; nothing is sent automatically."
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Overdue",
            value: counts.overdue,
            tone: "text-rose-600",
            icon: CircleAlert,
          },
          {
            label: "Due today",
            value: counts.today,
            tone: "text-amber-600",
            icon: Clock,
          },
          {
            label: "Upcoming (7 days)",
            value: counts.upcoming,
            tone: "text-sky-600",
            icon: CalendarClock,
          },
          {
            label: "Action needed",
            value: counts.actionable,
            tone: "text-brand-strong",
            icon: Bell,
          },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <div key={tile.label} className="surface flex items-center gap-3 px-4 py-3">
              <span className={`grid h-9 w-9 place-items-center rounded-xl bg-slate-50 ${tile.tone}`}>
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="num text-[20px] font-semibold leading-none text-ink">{tile.value}</p>
                <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  {tile.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {QUEUE_FILTERS.map((option) => (
          <button
            key={option.id}
            onClick={() => setFilter(option.id)}
            className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
              filter === option.id
                ? "bg-ink text-white"
                : "border border-border bg-white text-slate-600 hover:border-brand/40 hover:text-brand-strong"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <SectionCard
        title="Queue"
        subtitle={`${visible.length} item${visible.length === 1 ? "" : "s"} · rules only, no automatic sending`}
        bodyClassName="p-0"
      >
        {visible.length ? (
          <ul className="divide-y divide-border">
            {visible.map((item) => (
              <li key={item.key} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-semibold text-ink">{capitalizeInitial(item.clientName)}</p>
                      <StatusBadge status={item.status} />
                      <span className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
                        {item.kind}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] text-slate-700">{item.label}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      <span>Due {item.dueDate ? fmtDate(item.dueDate) : "not set"}</span>
                      <span className={item.status === "Overdue" ? "font-medium text-rose-600" : ""}>
                        {item.daysLabel}
                      </span>
                      <span>Reminder stage: {item.milestone}</span>
                      {item.nextReminder?.date && (
                        <span className="font-medium text-slate-600">
                          Next reminder: {item.nextReminder.label} ({fmtDate(item.nextReminder.date)})
                        </span>
                      )}
                      {item.caseTitle && <span>· {item.caseTitle}</span>}
                      {item.lastContact && (
                        <span className="text-slate-500">
                          Last contact logged {relative(item.lastContact)}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.kind === "Tax case deadline" && item.caseId && (
                      <Button asChild size="sm" variant="ghost" className="h-8 text-[12px]">
                        <Link href={buildHref("/cases/$caseId", { caseId: item.caseId })}>Open case</Link>
                      </Button>
                    )}
                    {item.requestId && (
                      <Button asChild size="sm" variant="ghost" className="h-8 text-[12px]">
                        <Link
                          href={buildHref("/requests/$requestId", {
                            requestId: item.requestId,
                          })}
                        >
                          Open request
                        </Link>
                      </Button>
                    )}
                    {!item.complete && item.eligible && (
                      <>
                        {item.kind !== "Tax case deadline" && (
                          <Button
                            size="sm"
                            onClick={() => prepareWhatsApp(item)}
                            disabled={busyKey === item.key}
                            className="h-8 gap-1.5 bg-brand text-[12px] text-white hover:bg-brand-strong"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp reminder
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => logContact(item)}
                          disabled={busyKey === item.key}
                          className="h-8 gap-1.5 text-[12px]"
                        >
                          <PhoneCall className="h-3.5 w-3.5" /> Log contact
                        </Button>
                        {item.nextReminder?.date && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => snooze(item)}
                            disabled={busyKey === item.key}
                            className="h-8 gap-1.5 text-[12px]"
                            title={`Hide until ${item.nextReminder.label} (${fmtDate(item.nextReminder.date)})`}
                          >
                            <Clock className="h-3.5 w-3.5" /> Hide until {fmtDate(item.nextReminder.date)}
                          </Button>
                        )}
                      </>
                    )}
                    {item.lastContactLog && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => undoContact(item, item.lastContactLog)}
                        disabled={busyKey === item.key}
                        className="h-8 gap-1.5 text-[12px] text-slate-600"
                        title="Correct a contact log that was entered by mistake"
                      >
                        Undo contact log
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-4">
            <EmptyState
              icon={Bell}
              title="Nothing in this view"
              description="No requirement matches this filter. Items arrive here as document requests and client deadlines approach."
            />
          </div>
        )}
      </SectionCard>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-border bg-white px-3.5 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">
          <span className="font-medium text-ink">How this works.</span> A reminder can appear at 7 days, 3
          days, 1 day, on the due date and once overdue. <span className="font-medium">Log contact</span>{" "}
          records that you called or sent a message; it hides this milestone, but does not mean the client
          replied or completed the request. It also appears in Communication Centre's recent history. The next
          reminder date is shown on each item. <span className="font-medium">Hide until [date]</span>{" "}
          temporarily removes that item until the displayed date; overdue items can return the following day.
          The queue recalculates when you open or refresh it and does not send automatic notifications.
          WhatsApp only opens a draft; this app does not send messages or track delivery or replies. To
          correct a contact later, choose the Contact logged filter and use Undo contact log.
        </p>
      </div>
    </div>
  );
}
