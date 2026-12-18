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
import { NOTICE_STATUSES, NOTICE_TYPES } from "@/features/notices/config/notices";
import { capitalizeInitial } from "@/lib/format";

export default function NoticeFormDialog({ open, onOpenChange, notice, fixedClientId, onSaved }) {
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const invalidate = useInvalidate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);

  const blank = useMemo(
    () => ({
      client_id: fixedClientId || "",
      case_id: "",
      notice_type: NOTICE_TYPES[0],
      reference: "",
      authority: "Federal Board of Revenue, Regional Tax Office",
      tax_year: "2025",
      client_received_date: "",
      issue_date: "",
      response_deadline: "",
      status: "New",
      summary: "",
    }),
    [fixedClientId],
  );

  useEffect(() => {
    if (!open) return;
    setForm(
      notice
        ? { ...blank, ...notice }
        : {
            ...blank,
          },
    );
  }, [open, notice, blank]);

  if (!form) return null;

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const client = clients.find((item) => item.id === form.client_id);
  const linkedCase = cases.find((item) => item.id === form.case_id);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.client_id || saving) return;
    setSaving(true);
    const payload = {
      client_id: form.client_id,
      client_name: client?.name || "",
      case_id: form.case_id,
      notice_type: form.notice_type,
      reference: form.reference,
      authority: form.authority,
      tax_year: form.tax_year,
      client_received_date: form.client_received_date || null,
      issue_date: form.issue_date,
      response_deadline: form.response_deadline,
      status: form.status,
      summary: form.summary,
      supporting_docs: notice?.supporting_docs || [],
      draft_response: notice?.draft_response || "",
      submission_note: notice?.submission_note || "",
    };

    if (notice) {
      await db.notices.update(notice.id, payload);
      toast.success("Notice updated");
    } else {
      await db.notices.create(payload);
      toast.success("Notice recorded");
    }

    await logActivity({
      action: notice ? "Notice updated" : "FBR notice recorded",
      detail: `${payload.notice_type} · ${payload.reference || "no reference"}`,
      entity_type: "notice",
      entity_id: notice?.id || "",
      client_id: payload.client_id,
      client_name: payload.client_name,
      case_id: linkedCase?.id || "",
    });

    invalidate(["notices", "activity"]);
    setSaving(false);
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{notice ? "Edit notice" : "Record FBR notice"}</DialogTitle>
          <DialogDescription>
            Record notices and prepare response drafts here. FilerFrame does not submit anything to FBR.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Client" required>
              <select
                className={inputClass}
                value={form.client_id}
                onChange={set("client_id")}
                disabled={!!fixedClientId}
              >
                <option value="">Select client</option>
                {clients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {capitalizeInitial(item.name)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Notice type">
              <select className={inputClass} value={form.notice_type} onChange={set("notice_type")}>
                {NOTICE_TYPES.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Notice reference">
              <input
                className={inputClass}
                value={form.reference}
                onChange={set("reference")}
                placeholder="e.g. RTO/KHI/2026/1184"
              />
            </FormField>
            <FormField label="Issuing authority">
              <input className={inputClass} value={form.authority} onChange={set("authority")} />
            </FormField>
            <FormField label="Tax year">
              <select className={inputClass} value={form.tax_year} onChange={set("tax_year")}>
                {["2023", "2024", "2025", "2026"].map((year) => (
                  <option key={year}>{year}</option>
                ))}
              </select>
            </FormField>
            <FormField
              label="Date received by client"
              hint="Enter when the client received the notice, if known."
            >
              <input
                type="date"
                className={inputClass}
                value={form.client_received_date || ""}
                onChange={set("client_received_date")}
              />
            </FormField>
            <FormField
              label="Issue date"
              hint="Copy the date printed on the notice. It is not automatically filled in."
            >
              <input
                type="date"
                className={inputClass}
                value={form.issue_date || ""}
                onChange={set("issue_date")}
              />
            </FormField>
            <FormField
              label="Response deadline"
              hint="Copy the deadline stated in the notice. FilerFrame does not calculate it."
            >
              <input
                type="date"
                className={inputClass}
                value={form.response_deadline || ""}
                onChange={set("response_deadline")}
              />
            </FormField>
            <FormField label="Related case">
              <select className={inputClass} value={form.case_id} onChange={set("case_id")}>
                <option value="">No case</option>
                {cases
                  .filter((item) => item.client_id === form.client_id)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.case_id} · {item.service_type}
                    </option>
                  ))}
              </select>
            </FormField>
            <FormField label="Notice status">
              <select className={inputClass} value={form.status} onChange={set("status")}>
                {NOTICE_STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </FormField>
            <FormField label="What the notice asks for" className="sm:col-span-2">
              <textarea className={textareaClass} value={form.summary} onChange={set("summary")} />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-ink text-white hover:bg-ink/90">
              {saving ? "Saving…" : notice ? "Save notice" : "Add notice"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
