"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { buildHref } from "@/lib/navigation";

import { MessageSquare, Copy, Check, MessageCircle, PhoneCall, Send, Info } from "lucide-react";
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
import { fmtDate, relative } from "@/lib/format";

const LANGUAGES = ["English", "Urdu", "Roman Urdu"];

export default function CommunicationPage() {
  const { practiceName, lawyerName } = usePracticeProfile();
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const { data: requests = [] } = useCollection("requests", db.requests);
  const { data: messages = [] } = useCollection("messages", db.messages);
  const invalidate = useInvalidate();

  const [clientId, setClientId] = useState("");
  const [caseId, setCaseId] = useState("");
  const [templateId, setTemplateId] = useState("initial");
  const [language, setLanguage] = useState("English");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  const activeClientId = clientId || clients[0]?.id || "";
  const client = clients.find((item) => item.id === activeClientId);
  const clientCases = cases.filter((item) => item.client_id === activeClientId);
  const activeCase = cases.find((item) => item.id === caseId) || clientCases[0];
  const template = MESSAGE_TEMPLATES.find((item) => item.id === templateId) || MESSAGE_TEMPLATES[0];

  const pendingItems = useMemo(() => {
    const openRequest = requests.find(
      (request) =>
        request.client_id === activeClientId && ["Sent", "Partially Submitted"].includes(request.status),
    );
    if (openRequest) {
      const missing = (openRequest.items || [])
        .filter((item) => item.status !== "Received")
        .map((item) => item.label);
      if (missing.length) return missing;
    }
    return (activeCase?.checklist || [])
      .filter((item) => item.kind === "document" && item.status !== "Received")
      .map((item) => item.label);
  }, [requests, activeClientId, activeCase]);

  useEffect(() => {
    if (!client) return;
    const items = pendingItems.length
      ? pendingItems.map((item) => `• ${item}`).join("\n")
      : "• No outstanding documents";
    const filled = template.body[language]
      .replaceAll("{{client}}", client.name)
      .replaceAll("{{service}}", activeCase?.service_type || "tax matter")
      .replaceAll("{{tax_year}}", activeCase?.tax_year || "2026")
      .replaceAll("{{due}}", fmtDate(activeCase?.due_date))
      .replaceAll("{{status}}", activeCase?.status || "in progress")
      .replaceAll("{{items}}", items)
      .replaceAll("{{firm}}", practiceName);
    setMessage(filled);
  }, [client?.id, activeCase?.id, templateId, language, pendingItems.join("|"), practiceName]);

  const logMessage = async (status, followUp = false) => {
    if (!client) return;
    await db.messages.create({
      client_id: client.id,
      client_name: client.name,
      case_id: activeCase?.id || "",
      channel: "WhatsApp",
      message_type: template.label,
      language,
      message,
      logged_by: lawyerName,
      status,
      follow_up: followUp,
    });
    await logActivity({
      action: followUp ? "Manual follow-up recorded" : "Client message prepared",
      detail: `${template.label} · ${client.name}`,
      entity_type: "request",
      client_id: client.id,
      client_name: client.name,
      case_id: activeCase?.id || "",
    });
    invalidate(["messages", "activity"]);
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

  const logFollowUp = async () => {
    await logMessage("Follow-up logged", true);
    toast.success("Follow-up recorded");
  };

  return (
    <div>
      <PageHeader
        meta="Follow-ups"
        title="Communication centre"
        description="Prepare consistent WhatsApp follow-ups in English, Urdu or Roman Urdu — then record what was actually sent."
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p className="text-[11.5px] leading-relaxed text-sky-900">
          Messages open in WhatsApp click-to-chat; nothing is sent automatically. There is no WhatsApp
          Business API integration in Phase 1 — the log records what the lawyer did manually.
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
                    {item.name}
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
              {pendingItems.length === 1 ? "" : "s"} inserted automatically — edit freely before sending.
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
            <Button onClick={logFollowUp} variant="outline" className="h-9 gap-1.5 text-[12.5px]">
              <PhoneCall className="h-3.5 w-3.5" /> Log follow-up
            </Button>
          </div>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Client upload link" subtitle="For the selected case's document request">
            {(() => {
              const request = requests.find((item) => item.client_id === activeClientId);
              if (!request) {
                return (
                  <p className="text-[12px] text-muted-foreground">
                    No document request exists for this client yet.
                  </p>
                );
              }
              return (
                <div className="space-y-2">
                  <Link
                    href={buildHref("/requests/$requestId", { requestId: request.id })}
                    className="text-left text-[11.5px] font-medium text-brand-strong hover:underline"
                  >
                    Open the request to create or copy its secure client link
                  </Link>
                  <Button
                    onClick={launchWhatsAppDraft}
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1.5 text-[11.5px]"
                  >
                    <Send className="h-3.5 w-3.5" /> Send request by WhatsApp
                  </Button>
                </div>
              );
            })()}
          </SectionCard>

          <SectionCard
            title="Recent communications"
            subtitle="Manual log for this practice"
            bodyClassName="p-0"
          >
            {messages.length ? (
              <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
                {messages.map((entry) => (
                  <li key={entry.id} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[12px] font-medium text-ink">{entry.client_name}</p>
                      <StatusBadge status={entry.channel} dot={false} />
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {entry.message_type} · {entry.language} · {relative(entry.created_date)}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                      {entry.message.slice(0, 140)}…
                    </p>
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
