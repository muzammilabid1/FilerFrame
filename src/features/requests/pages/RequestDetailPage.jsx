"use client";
import { buildHref } from "@/lib/navigation";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  ArrowLeft,
  Copy,
  MessageCircle,
  Check,
  FolderOpen,
  Inbox,
  RotateCcw,
  PencilLine,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import SectionCard from "@/components/common/SectionCard";
import EmptyState from "@/components/common/EmptyState";
import RequestEditDialog from "@/features/requests/components/RequestEditDialog";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate, useRecord } from "@/lib/data";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";
import { buildRequestMessage, logCommunication, openWhatsApp } from "@/features/communication/lib/messages";
import { WHATSAPP_NUMBER_HELP } from "@/features/communication/lib/whatsapp";
import { requestStatusFromItems, syncCaseChecklist } from "@/features/cases/lib/checklist";
import { activeClientLink, clientLinkUrl, useClientLinks } from "@/features/requests/lib/client-links";
import ClientLinkCard from "@/features/requests/components/ClientLinkCard";
import { capitalizeInitial, fmtDate } from "@/lib/format";
import { formatRequestTitle } from "@/features/requests/lib/presentation";

const ITEM_STATUSES = ["Requested", "Received", "Replacement Required", "Not Applicable"];

export default function RequestDetailPage() {
  const { requestId } = useParams();
  const { data: request, isLoading } = useRecord("requests", db.requests, requestId);
  const { data: documents = [] } = useCollection("documents", db.documents, {
    request_id: requestId,
  });
  const { data: client } = useRecord("clients", db.clients, request?.client_id);
  const { data: linkedCase } = useRecord("cases", db.cases, request?.case_id);
  const invalidate = useInvalidate();
  const { practiceName, lawyerName } = usePracticeProfile();
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const { data: links = [] } = useClientLinks(request?.id);
  const activeLink = activeClientLink(links);

  useEffect(() => {
    if (request) setStatus(request.status);
  }, [request?.id, request?.status]);

  const items = request?.items || [];
  const received = items.filter((item) => item.status === "Received").length;

  const persist = async (patch, activity) => {
    await db.requests.update(request.id, patch);
    if (activity) {
      await logActivity({
        action: activity,
        detail: request.title,
        entity_type: "request",
        entity_id: request.id,
        client_id: request.client_id,
        client_name: request.client_name,
        case_id: linkedCase?.id || "",
      });
    }
    invalidate(["requests", "activity", "cases"]);
  };

  const setItemStatus = async (label, value) => {
    const nextItems = items.map((item) => (item.label === label ? { ...item, status: value } : item));
    await persist(
      { items: nextItems, status: requestStatusFromItems(nextItems) },
      `Request item marked ${value}`,
    );
    if (value === "Received") await syncCaseChecklist(linkedCase, [label]);
    toast.success(`${label} → ${value}`);
  };

  const copyLink = async () => {
    if (!activeLink) {
      toast.error("Generate a client portal link first — the card is in the right column");
      return;
    }
    const link = clientLinkUrl(activeLink.token);
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    await logCommunication({
      actor: lawyerName,
      clientId: request.client_id,
      clientName: request.client_name,
      caseId: request.case_id,
      channel: "Portal",
      messageType: "Document request link",
      message: link,
      status: "Copied",
    });
    invalidate(["messages", "activity"]);
    toast.success("Client portal link copied — it opens this request only");
  };

  const startWhatsApp = async () => {
    if (!activeLink) {
      toast.error("Generate a client portal link first — the card is in the right column");
      return;
    }
    const message = buildRequestMessage({
      request: { ...request, items },
      practiceName,
      serviceLabel: linkedCase?.service_type || request.case_title,
      portalLink: clientLinkUrl(activeLink.token),
    });
    if (!openWhatsApp(client?.whatsapp || client?.phone, message)) {
      toast.error(WHATSAPP_NUMBER_HELP);
      return;
    }
    await logCommunication({
      actor: lawyerName,
      clientId: request.client_id,
      clientName: request.client_name,
      caseId: request.case_id,
      messageType: "Document request",
      message,
      status: "WhatsApp opened",
    });
    invalidate(["messages", "activity"]);
    toast.success("WhatsApp opened with a prepared draft — nothing was sent automatically");
  };

  if (isLoading) return <div className="surface h-64 animate-pulse" />;

  if (!request) {
    return (
      <EmptyState
        title="Request not found"
        description="This request may have been removed or may no longer be available."
      >
        <Link href="/requests">
          <Button variant="outline">Back to requests</Button>
        </Link>
      </EmptyState>
    );
  }

  return (
    <div>
      <Link
        href="/requests"
        className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All requests
      </Link>

      <PageHeader
        meta="Document request"
        title={formatRequestTitle(request.title, request.client_name)}
        description={
          <>
            <Link
              href={buildHref("/clients/$clientId", {
                clientId: request.client_id,
              })}
              className="font-medium text-brand-strong hover:underline"
            >
              {capitalizeInitial(request.client_name)}
            </Link>
            {request.case_id && linkedCase ? (
              <>
                {" · "}
                <Link
                  href={buildHref("/cases/$caseId", {
                    caseId: request.case_id,
                  })}
                  className="font-medium text-brand-strong hover:underline"
                >
                  {linkedCase.case_id}
                </Link>
              </>
            ) : null}
            {" · requested "}
            {fmtDate(request.requested_date || request.created_date)}
          </>
        }
      >
        <select
          value={status}
          onChange={async (event) => {
            setStatus(event.target.value);
            await persist({ status: event.target.value }, `Request marked ${event.target.value}`);
          }}
          className={`${inputClass} h-9 w-[180px] text-[12.5px]`}
        >
          {["Draft", "Sent", "Partially Submitted", "Submitted", "Closed"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <Button variant="outline" onClick={copyLink} className="h-9 gap-1.5 text-[13px]">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button variant="outline" onClick={startWhatsApp} className="h-9 gap-1.5 text-[13px]">
          <MessageCircle className="h-3.5 w-3.5" /> Open in WhatsApp
        </Button>
        <Button variant="outline" onClick={() => setEditOpen(true)} className="h-9 gap-1.5 text-[13px]">
          <PencilLine className="h-3.5 w-3.5" /> Edit request
        </Button>
      </PageHeader>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="surface p-4">
          <p className="label-xs">Request status</p>
          <div className="mt-2">
            <StatusBadge status={request.status} />
          </div>
        </div>
        <div className="surface p-4">
          <p className="label-xs">Documents received</p>
          <p className="num mt-2 font-heading text-[20px] font-semibold leading-none text-ink">
            {received}/{items.length}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand"
              style={{
                width: `${items.length ? (received / items.length) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
        <div className="surface p-4">
          <p className="label-xs">Reply needed by</p>
          <p className="mt-2 font-heading text-[15px] font-semibold text-ink">{fmtDate(request.due_date)}</p>
          {request.submitted_date && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              Client submitted {fmtDate(request.submitted_date)}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionCard
            title="Requested documents"
            subtitle="Click a status to update what has arrived"
            bodyClassName="p-0"
          >
            <ul className="divide-y divide-border">
              {items.map((item) => {
                const doc = documents.find((record) => record.doc_type === item.label);
                return (
                  <li key={item.label} className="flex flex-wrap items-center gap-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-ink">{item.label}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.required ? "Required" : "Optional"}
                        {doc ? ` · file: ${doc.name}` : ""}
                        {item.note ? ` · ${item.note}` : ""}
                      </p>
                    </div>
                    <select
                      value={item.status}
                      onChange={(event) => setItemStatus(item.label, event.target.value)}
                      className={`${inputClass} h-7 w-[175px] text-[11.5px]`}
                    >
                      {ITEM_STATUSES.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  </li>
                );
              })}
              {!items.length && (
                <li className="px-4 py-6 text-center text-[12px] text-muted-foreground">
                  No items on this request.
                </li>
              )}
            </ul>
          </SectionCard>

          <SectionCard title="Client answers" subtitle="Responses submitted through the document portal">
            {(request.questions || []).length ? (
              <ul className="space-y-3">
                {(request.questions || []).map((question, index) => (
                  <li key={index} className="rounded-xl border border-border px-3 py-2.5">
                    <p className="text-[12px] font-medium text-ink">{question.question}</p>
                    <p className="mt-1 text-[12px] text-slate-600">
                      {question.answer || <span className="text-slate-400">Not answered yet</span>}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-muted-foreground">No questions were added to this request.</p>
            )}
          </SectionCard>

          <SectionCard title="Message sent" subtitle="Client-facing wording">
            <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-[12px] leading-relaxed text-slate-700">
              {request.message}
            </pre>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <ClientLinkCard request={request} client={client} linkedCase={linkedCase} />

          <SectionCard title="Received files" bodyClassName="p-0">
            {documents.length ? (
              <ul className="divide-y divide-border">
                {documents.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-2 px-4 py-3">
                    <FolderOpen className="h-4 w-4 shrink-0 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-ink">{doc.name}</p>
                      <p className="text-[10.5px] text-muted-foreground">
                        {doc.doc_type} · {doc.status}
                      </p>
                    </div>
                    <StatusBadge status={doc.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={Inbox}
                title="Nothing submitted yet"
                description="Open the client preview to review the request and upload documents."
              />
            )}
          </SectionCard>

          <SectionCard title="Request replacement" subtitle="Ask the client for a clearer copy">
            <p className="text-[12px] leading-relaxed text-slate-600">
              Mark any item as <span className="font-medium">Replacement Required</span> above, then open the
              client preview to show how the request appears with that note.
            </p>
            <Button
              variant="outline"
              className="mt-3 h-8 w-full gap-1.5 text-[12px]"
              onClick={() => {
                const nextItems = items.map((item) =>
                  item.status === "Received" && !item.replacement
                    ? { ...item, status: "Replacement Required" }
                    : item,
                );
                if (nextItems.some((item, index) => item.status !== items[index].status)) {
                  persist({ items: nextItems, status: "Partially Submitted" }, "Replacement requested");
                  toast.success("Replacement requested for received items");
                } else {
                  toast.info("Mark a received item first, then request a replacement");
                }
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Request from received items
            </Button>
          </SectionCard>
        </div>
      </div>

      <RequestEditDialog open={editOpen} onOpenChange={setEditOpen} request={request} />
    </div>
  );
}
