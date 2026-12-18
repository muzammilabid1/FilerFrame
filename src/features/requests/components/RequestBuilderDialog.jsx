"use client";
import { buildHref } from "@/lib/navigation";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import FormField, { inputClass, textareaClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate } from "@/lib/data";
import { serviceTemplate } from "@/features/cases/config/services";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";
import { buildRequestMessage, logCommunication, openWhatsApp } from "@/features/communication/lib/messages";
import { capitalizeInitial } from "@/lib/format";

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function RequestBuilderDialog({ open, onOpenChange, clientId, caseId, onCreated }) {
  const navigate = useRouter();
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const invalidate = useInvalidate();
  const { practiceName, lawyerName } = usePracticeProfile();
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [openAfter, setOpenAfter] = useState(false);
  const [form, setForm] = useState(null);

  const defaults = useMemo(
    () => ({
      client_id: clientId || "",
      case_id: caseId || "",
      due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      message: `Assalam-o-Alaikum,\n\nWe are preparing your tax filing and need the documents listed below. Please share clear copies at your earliest convenience.\n\nRegards,\n${practiceName}`,
    }),
    [clientId, caseId, practiceName],
  );

  useEffect(() => {
    if (!open) return;
    setForm({ ...defaults });
  }, [open, defaults]);

  const linkedCase = cases.find((item) => item.id === form?.case_id);
  const client = clients.find((item) => item.id === form?.client_id);
  const clientCases = cases.filter((item) => item.client_id === form?.client_id);
  const suggested = linkedCase
    ? (linkedCase.checklist || []).filter((item) => item.kind === "document").map((item) => item.label)
    : serviceTemplate(linkedCase?.service_type || "Income Tax Return Preparation").documents;

  const [selectedDocs, setSelectedDocs] = useState([]);
  const [questions, setQuestions] = useState("");

  useEffect(() => {
    if (!open) return;
    setSelectedDocs(suggested.length ? suggested : []);
    setQuestions("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, form?.case_id]);

  if (!form) return null;

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const toggleDoc = (label) =>
    setSelectedDocs((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );

  const submit = async (event) => {
    event.preventDefault();
    if (!form.client_id || !selectedDocs.length || saving) return;
    setSaving(true);
    setSubmitError("");
    let created;
    try {
      created = await db.requests.create({
        title: `${linkedCase?.service_type || "Document request"} for ${capitalizeInitial(client?.name)}`,
        client_id: form.client_id,
        client_name: client?.name || "",
        case_id: form.case_id,
        case_title: linkedCase?.title || "",
        message: form.message,
        requested_date: todayISO(),
        due_date: form.due_date,
        status: "Sent",
        items: selectedDocs.map((label) => ({
          label,
          required: true,
          status: "Requested",
          note: "",
        })),
        questions: questions
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((question) => ({ question, answer: "" })),
      });

      if (linkedCase) {
        const checklist = (linkedCase.checklist || []).map((item) =>
          item.kind === "document" && selectedDocs.includes(item.label)
            ? { ...item, status: "Requested" }
            : item,
        );
        await db.cases.update(linkedCase.id, { checklist });
      }

      const whatsappMessage = buildRequestMessage({
        request: created,
        practiceName,
        serviceLabel: linkedCase?.service_type,
      });

      await logCommunication({
        actor: lawyerName,
        clientId: created.client_id,
        clientName: created.client_name,
        caseId: created.case_id,
        messageType: "Document request",
        message: whatsappMessage,
        status: "Drafted",
      });

      if (openAfter) openWhatsApp(client?.whatsapp || client?.phone, whatsappMessage);

      await logActivity({
        action: "Document request sent",
        detail: `${selectedDocs.length} items requested from ${client?.name || ""}`,
        entity_type: "request",
        entity_id: created.id,
        client_id: form.client_id,
        client_name: client?.name || "",
        case_id: linkedCase?.id || "",
      });

      invalidate(["requests", "cases", "activity", "messages"]);
      setSaving(false);
      onOpenChange(false);
      toast.success("Document request created");
      if (onCreated) onCreated(created);
      else navigate.push(buildHref("/requests/$requestId", { requestId: created.id }));
    } catch (error) {
      setSaving(false);
      if (created?.id) {
        invalidate(["requests", "cases", "activity", "messages"]);
        onOpenChange(false);
        toast.warning("The request was created, but some follow-up details could not be saved.");
        if (onCreated) onCreated(created);
        else navigate.push(buildHref("/requests/$requestId", { requestId: created.id }));
        return;
      }
      setSubmitError(
        error.message?.includes("Related record is unavailable")
          ? "The selected client or case is no longer available. Refresh the page, choose it again, and retry."
          : error.message || "The document request could not be created. Please try again.",
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Request documents from client</DialogTitle>
          <DialogDescription>
            Create a request and generate a secure, time-limited link for the client to submit documents.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          {submitError && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700"
            >
              {submitError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Client" required>
              <select
                className={inputClass}
                value={form.client_id}
                onChange={set("client_id")}
                disabled={!!clientId}
              >
                <option value="">Select client</option>
                {clients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {capitalizeInitial(item.name)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Case">
              <select className={inputClass} value={form.case_id} onChange={set("case_id")}>
                <option value="">No case</option>
                {clientCases.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.case_id} · {item.service_type}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Reply needed by">
              <input type="date" className={inputClass} value={form.due_date} onChange={set("due_date")} />
            </FormField>
          </div>

          <div>
            <p className="mb-2 text-[11.5px] font-medium text-slate-600">
              Documents to request ({selectedDocs.length} selected)
            </p>
            <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-border bg-slate-50/60 p-3">
              {suggested.map((label) => (
                <label
                  key={label}
                  className="flex cursor-pointer items-start gap-2 text-[12.5px] text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={selectedDocs.includes(label)}
                    onChange={() => toggleDoc(label)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-brand accent-[hsl(var(--brand))]"
                  />

                  {label}
                </label>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Suggested from the case checklist. Templates are customisable workflows, not exhaustive legal
              requirements.
            </p>
          </div>

          <FormField label="Optional questions for the client" hint="One question per line.">
            <textarea
              className={textareaClass}
              value={questions}
              onChange={(event) => setQuestions(event.target.value)}
              placeholder={"Any change of employer during the year?\nAny new bank account opened?"}
            />
          </FormField>

          <FormField
            label="Message to the client"
            hint="The WhatsApp draft adds the requested list and a preview link to this wording."
          >
            <textarea className={textareaClass} value={form.message} onChange={set("message")} />
          </FormField>

          <label className="flex items-start gap-2 text-[12px] text-slate-600">
            <input
              type="checkbox"
              checked={openAfter}
              onChange={(event) => setOpenAfter(event.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 accent-[hsl(var(--brand))]"
            />
            Open WhatsApp after creating. A draft will be prepared, but not sent automatically.
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving || !selectedDocs.length}
              className="bg-ink text-white hover:bg-ink/90"
            >
              {saving ? "Creating…" : "Create request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
