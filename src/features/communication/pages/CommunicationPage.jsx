"use client";
import { useEffect, useMemo, useState } from "react";

import { MessageSquare, Copy, Check, MessageCircle, PhoneCall, Info } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import SectionCard from "@/components/common/SectionCard";
import StatusBadge from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate } from "@/lib/data";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";
import { MESSAGE_TEMPLATES } from "@/features/communication/config/templates";
import { openWhatsApp } from "@/features/communication/lib/messages";
import { WHATSAPP_NUMBER_HELP } from "@/features/communication/lib/whatsapp";
import {
  firstOpenRequest,
  outstandingRequestItems,
  requestsForCase,
} from "@/features/communication/lib/case-request";
import { buildReminderQueue } from "@/features/reminders/lib/reminders";
import ClientLinkCard from "@/features/requests/components/ClientLinkCard";
import { capitalizeInitial, fmtDate, relative } from "@/lib/format";

const LANGUAGES = ["English", "Urdu", "Roman Urdu"];

export default function CommunicationPage() {
  const { practiceName, lawyerName } = usePracticeProfile();
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const { data: requests = [] } = useCollection("requests", db.requests);
  const { data: messages = [] } = useCollection("messages", db.messages);
  const { data: deadlines = [] } = useCollection("deadlines", db.deadlines);
  const { data: notices = [] } = useCollection("notices", db.notices);
  const { data: reminderLogs = [] } = useCollection(
    "reminders",
    db.reminderLogs,
    {},
    { sort: "-occurred_at", limit: 400 },
  );
  const invalidate = useInvalidate();

  const [clientId, setClientId] = useState("");
  const [caseId, setCaseId] = useState("");
  const [templateId, setTemplateId] = useState("initial");
  const [language, setLanguage] = useState("English");
  const [relatedReminderKey, setRelatedReminderKey] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [undoingContactId, setUndoingContactId] = useState("");
  const reversedContactIds = useMemo(
    () =>
      new Set(
        messages
          .filter((entry) => entry.status === "Contact log undone")
          .map(
            (entry) =>
              entry.message.match(
                /^Correction: contact entry (.+) was logged by mistake and has been undone\.$/,
              )?.[1],
          )
          .filter(Boolean),
      ),
    [messages],
  );

  const activeClientId = clientId || clients[0]?.id || "";
  const client = clients.find((item) => item.id === activeClientId);
  const clientCases = cases.filter((item) => item.client_id === activeClientId);
  const activeCase = clientCases.find((item) => item.id === caseId) || clientCases[0];
  const reminderQueue = useMemo(
    () => buildReminderQueue({ requests, deadlines, notices, cases, logs: reminderLogs }),
    [requests, deadlines, notices, cases, reminderLogs],
  );
  const reminderOptions = reminderQueue.filter(
    (item) =>
      item.clientId === activeClientId && item.eligible && (!item.caseId || item.caseId === activeCase?.id),
  );
  const relatedReminder = reminderOptions.find((item) => item.key === relatedReminderKey);
  const template = MESSAGE_TEMPLATES.find((item) => item.id === templateId) || MESSAGE_TEMPLATES[0];
  const caseRequests = requestsForCase(requests, activeClientId, activeCase?.id);
  const openRequest = firstOpenRequest(caseRequests);
  const selectedRequest = openRequest || caseRequests[0];

  useEffect(() => {
    setRelatedReminderKey("");
  }, [activeClientId, activeCase?.id]);

  const pendingItems = useMemo(() => {
    if (openRequest) {
      const missing = outstandingRequestItems(openRequest);
      if (missing.length) return missing;
    }
    return (activeCase?.checklist || [])
      .filter((item) => item.kind === "document" && item.status !== "Received")
      .map((item) => item.label);
  }, [openRequest, activeCase]);

  useEffect(() => {
    if (!client) return;
    const items = pendingItems.length
      ? pendingItems.map((item) => `• ${item}`).join("\n")
      : "• No outstanding documents";
    const filled = template.body[language]
      .replaceAll("{{client}}", capitalizeInitial(client.name))
      .replaceAll("{{service}}", activeCase?.service_type || "tax matter")
      .replaceAll("{{tax_year}}", activeCase?.tax_year || "2026")
      .replaceAll("{{due}}", fmtDate(activeCase?.due_date))
      .replaceAll("{{status}}", activeCase?.status || "in progress")
      .replaceAll("{{items}}", items)
      .replaceAll("{{firm}}", practiceName);
    setMessage(filled);
  }, [client?.id, activeCase?.id, templateId, language, pendingItems.join("|"), practiceName]);

  const logMessage = async (status, contactLogged = false) => {
    if (!client) return;
    const savedMessage = await db.messages.create({
      client_id: client.id,
      client_name: client.name,
      case_id: activeCase?.id || "",
      channel: "WhatsApp",
      message_type: template.label,
      language,
      message,
      logged_by: lawyerName,
      status,
      follow_up: contactLogged,
    });
    await logActivity({
      action: contactLogged ? "Client contact recorded" : "Client message prepared",
      detail: `${template.label} · ${client.name}`,
      entity_type: "request",
      client_id: client.id,
      client_name: client.name,
      case_id: activeCase?.id || "",
    });
    invalidate(["messages", "activity"]);
    return savedMessage;
  };

  const copy = async () => {
    await navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    await logMessage("Copied");
    toast.success("Message copied");
  };

  const launchWhatsAppDraft = async () => {
    if (!openWhatsApp(client?.whatsapp || client?.phone, message)) {
      toast.error(WHATSAPP_NUMBER_HELP);
      return;
    }
    await logMessage("WhatsApp opened");
  };

  const logContact = async () => {
    if (!client || savingContact) return;
    if (relatedReminderKey && !relatedReminder) {
      toast.error("That reminder changed or was handled. Refresh this page and choose it again.");
      return;
    }
    setSavingContact(true);
    try {
      let contactEntry;
      if (relatedReminder) {
        const result = await db.reminderContacts.log({
          reminderKey: relatedReminder.key,
          occurrence: relatedReminder.occurrenceId || relatedReminder.occurrence || "none",
          channel: "WhatsApp",
          messageType: template.label,
          language,
          message,
        });
        contactEntry = result.communication;
        invalidate(["messages", "reminders", "activity"]);
      } else {
        contactEntry = await logMessage("Contact logged", true);
      }
      toast.success(
        relatedReminder
          ? "Contact recorded in Communication Centre and the selected reminder"
          : "Client contact recorded; no reminder was changed",
        {
          duration: 12000,
          action: {
            label: "Undo",
            onClick: () => void undoContact(contactEntry),
          },
        },
      );
    } catch (error) {
      toast.error(error.message || "Could not record contact. Please try again.");
    } finally {
      setSavingContact(false);
    }
  };

  const undoContact = async (contactEntry) => {
    if (!contactEntry?.id || undoingContactId === contactEntry.id) return;
    setUndoingContactId(contactEntry.id);
    try {
      await db.reminderContacts.undo({ communicationLogId: contactEntry.id });
      invalidate(["messages", "reminders", "activity"]);
      toast.success("Contact entry undone; the correction is saved in the history");
    } catch {
      toast.error("Could not undo this contact entry. Please try again.");
      return;
    } finally {
      setUndoingContactId("");
    }
  };

  return (
    <div>
      <PageHeader
        meta="Follow-ups"
        title="Communication centre"
        description="Prepare a WhatsApp draft in English, Urdu or Roman Urdu, then record when you have actually contacted the client."
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p className="text-[11.5px] leading-relaxed text-sky-900">
          Open WhatsApp only prepares a draft; you must send it there. Use Log contact after you call or send
          a message. It records your outreach, not delivery or a client reply. Replies are not synced from
          WhatsApp. Select a related reminder only when the contact was about that item; leaving it blank
          keeps the reminder queue unchanged.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <SectionCard title="Compose follow-up" subtitle="Client, template and language">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Client</span>
              <select
                value={activeClientId}
                onChange={(event) => setClientId(event.target.value)}
                className={inputClass}
              >
                {clients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {capitalizeInitial(item.name)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Case</span>
              <select
                value={activeCase?.id || ""}
                onChange={(event) => setCaseId(event.target.value)}
                className={inputClass}
              >
                {clientCases.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.case_id} · {item.service_type}
                  </option>
                ))}
                {!clientCases.length && <option value="">No cases</option>}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Message template</span>
              <select
                value={templateId}
                onChange={(event) => setTemplateId(event.target.value)}
                className={inputClass}
              >
                {MESSAGE_TEMPLATES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">
                Related reminder <span className="font-normal text-muted-foreground">(optional)</span>
              </span>
              <select
                value={relatedReminderKey}
                onChange={(event) => setRelatedReminderKey(event.target.value)}
                className={inputClass}
              >
                <option value="">General contact. Leave reminders unchanged.</option>
                {reminderOptions.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.kind}: {item.label} ({item.dueDate ? fmtDate(item.dueDate) : "no deadline"})
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted-foreground">
                Choose a reminder only when this contact was about that item. Logging it updates both pages.
              </p>
            </label>
          </div>

          <div className="mt-3 flex rounded-lg border border-border bg-white p-0.5">
            {LANGUAGES.map((option) => (
              <button
                key={option}
                onClick={() => setLanguage(option)}
                className={`flex-1 rounded-md px-2 py-1.5 text-[11.5px] font-medium transition-colors ${
                  language === option ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <div className="mt-3">
            <p className="mb-1.5 text-[11px] text-muted-foreground">
              {pendingItems.length} outstanding item
              {pendingItems.length === 1 ? "" : "s"} inserted automatically. Edit freely before sending.
            </p>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              dir={language === "Urdu" ? "rtl" : "ltr"}
              className="min-h-[240px] w-full resize-y rounded-xl border border-input bg-white p-3 text-[12.5px] leading-relaxed text-ink shadow-sm focus:border-brand/50 focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={copy} variant="outline" className="h-9 gap-1.5 text-[12.5px]">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} Copy
            </Button>
            <Button
              onClick={launchWhatsAppDraft}
              className="h-9 gap-1.5 bg-emerald-600 text-[12.5px] text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" /> Open WhatsApp
            </Button>
            <Button
              onClick={logContact}
              disabled={savingContact}
              variant="outline"
              className="h-9 gap-1.5 text-[12.5px]"
            >
              <PhoneCall className="h-3.5 w-3.5" /> Log contact
            </Button>
          </div>
        </SectionCard>

        <div className="space-y-4">
          {selectedRequest ? (
            <ClientLinkCard
              request={selectedRequest}
              client={client}
              linkedCase={activeCase}
              language={language}
            />
          ) : (
            <SectionCard title="Client upload link" subtitle="For the selected case's document request">
              <p className="text-[12px] text-muted-foreground">
                No document request exists for this client and case yet. Create one to generate a secure
                upload link and prepare its WhatsApp message.
              </p>
            </SectionCard>
          )}

          <SectionCard
            title="Recent communications"
            subtitle="Manual history, including contacts linked from Reminder Queue"
            bodyClassName="p-0"
          >
            {messages.length ? (
              <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
                {messages.map((entry) => (
                  <li key={entry.id} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[12px] font-medium text-ink">{capitalizeInitial(entry.client_name)}</p>
                      <StatusBadge status={entry.channel} dot={false} />
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {entry.message_type} · {entry.language} ·{" "}
                      {entry.status === "Follow-up logged" ? "Contact logged" : entry.status} ·{" "}
                      {relative(entry.created_date)}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                      {entry.message.slice(0, 140)}…
                    </p>
                    {["Contact logged", "Follow-up logged"].includes(entry.status) &&
                      !reversedContactIds.has(entry.id) && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="mt-1 h-7 px-2 text-[11px]"
                          disabled={undoingContactId === entry.id}
                          onClick={() => undoContact(entry)}
                        >
                          Undo contact log
                        </Button>
                      )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-center text-[12px] text-muted-foreground">
                No messages logged yet.
              </p>
            )}
          </SectionCard>

          <SectionCard title="Future automation" subtitle="What Phase 2 would add">
            <ul className="space-y-2 text-[11.5px] leading-relaxed text-slate-600">
              <li className="flex gap-2">
                <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                Scheduled reminders when a checklist item is overdue.
              </li>
              <li className="flex gap-2">
                <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                Approved WhatsApp Business templates with delivery receipts.
              </li>
              <li className="flex gap-2">
                <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                Automatic logging of client replies against the request.
              </li>
            </ul>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
