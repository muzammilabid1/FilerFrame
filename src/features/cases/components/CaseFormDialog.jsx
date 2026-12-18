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
import { CASE_STATUSES } from "@/features/cases/config/statuses";
import { PRIORITIES } from "@/lib/constants/priorities";
import { SERVICE_TYPES, serviceTemplate } from "@/features/cases/config/services";
import { capitalizeInitial } from "@/lib/format";

const today = () => new Date().toISOString().slice(0, 10);
const suggestedCaseTitle = (serviceType, clientName) =>
  `${serviceType}${clientName ? ` for ${capitalizeInitial(clientName)}` : ""}`.trim();

export default function CaseFormDialog({ open, onOpenChange, fixedClientId, caseRecord, onSaved }) {
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const invalidate = useInvalidate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);
  const [customTitle, setCustomTitle] = useState(false);

  const blank = useMemo(
    () => ({
      client_id: fixedClientId || "",
      title: "",
      service_type: "Income Tax Return Preparation",
      tax_year: "2026",
      priority: "Medium",
      start_date: today(),
      due_date: "",
      status: "Open",
      description: "",
    }),
    [fixedClientId],
  );

  useEffect(() => {
    if (!open) return;
    if (caseRecord) {
      const initial = { ...blank, ...caseRecord };
      const initialClient = clients.find((client) => client.id === initial.client_id);
      setForm(initial);
      setCustomTitle(
        !!initial.title &&
          initial.title !== suggestedCaseTitle(initial.service_type, initialClient?.name || ""),
      );
    } else {
      const firstClient = clients.find((client) => client.id === fixedClientId) || clients[0];
      setForm({
        ...blank,
        client_id: firstClient?.id || "",
      });
      setCustomTitle(false);
    }
  }, [open, caseRecord, fixedClientId, clients, blank]);

  if (!form) return null;

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const client = clients.find((item) => item.id === form.client_id);

  const onServiceChange = (event) => {
    const serviceType = event.target.value;
    setForm((current) => ({
      ...current,
      service_type: serviceType,
      title: customTitle ? current.title : suggestedCaseTitle(serviceType, client?.name || ""),
    }));
  };

  const onClientChange = (event) => {
    const clientId = event.target.value;
    const selectedClient = clients.find((item) => item.id === clientId);
    setForm((current) => ({
      ...current,
      client_id: clientId,
      title: customTitle
        ? current.title
        : suggestedCaseTitle(current.service_type, selectedClient?.name || ""),
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.client_id || saving) return;
    setSaving(true);
    const template = serviceTemplate(form.service_type);
    const payload = {
      client_id: form.client_id,
      client_name: client?.name || "",
      title: form.title || suggestedCaseTitle(form.service_type, client?.name || ""),
      service_type: form.service_type,
      tax_year: form.tax_year,
      priority: form.priority,
      start_date: form.start_date,
      due_date: form.due_date,
      status: form.status,
      description: form.description,
      progress: form.progress || 0,
      notes: form.notes || "",
    };

    if (caseRecord) {
      await db.cases.update(caseRecord.id, payload);
      await logActivity({
        action: "Case updated",
        detail: payload.title,
        entity_type: "case",
        entity_id: caseRecord.id,
        client_id: payload.client_id,
        client_name: payload.client_name,
        case_id: caseRecord.id,
      });
      toast.success("Case updated");
    } else {
      const checklist = [
        ...template.documents.map((label) => ({
          label,
          kind: "document",
          required: true,
          status: "Missing",
        })),
        ...template.questions.map((label) => ({
          label,
          kind: "question",
          required: true,
          status: "Missing",
        })),
      ];
      const created = await db.cases.create({
        ...payload,
        case_id: `TC-${form.tax_year}-${String(cases.length + 41).padStart(3, "0")}`,
        checklist,
      });
      await logActivity({
        action: "Case created",
        detail: `${created.case_id} · ${payload.title}`,
        entity_type: "case",
        entity_id: created.id,
        client_id: payload.client_id,
        client_name: payload.client_name,
        case_id: created.id,
      });
      toast.success("Tax case created with a suggested checklist");
    }

    invalidate(["cases", "activity", "clients"]);
    setSaving(false);
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{caseRecord ? "Edit tax case" : "Create tax case"}</DialogTitle>
          <DialogDescription>
            Suggested questions and documents are added automatically from the service template.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Client" required>
              <select
                className={inputClass}
                value={form.client_id}
                onChange={onClientChange}
                disabled={!!fixedClientId}
              >
                <option value="">Select a client</option>
                {clients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {capitalizeInitial(item.name)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Service type">
              <select className={inputClass} value={form.service_type} onChange={onServiceChange}>
                {SERVICE_TYPES.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Case title" className="sm:col-span-2">
              <input
                className={inputClass}
                value={form.title}
                onChange={(event) => {
                  const title = event.target.value;
                  setCustomTitle(!!title.trim());
                  setForm((current) => ({ ...current, title }));
                }}
                placeholder="e.g. Income Tax Return Preparation for Tax Year 2026"
              />
            </FormField>
            <FormField label="Tax year">
              <select className={inputClass} value={form.tax_year} onChange={set("tax_year")}>
                {["2023", "2024", "2025", "2026", "2027"].map((year) => (
                  <option key={year}>{year}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Priority">
              <select className={inputClass} value={form.priority} onChange={set("priority")}>
                {PRIORITIES.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Status">
              <select className={inputClass} value={form.status} onChange={set("status")}>
                {CASE_STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Start date">
              <input
                type="date"
                className={inputClass}
                value={form.start_date || ""}
                onChange={set("start_date")}
              />
            </FormField>
            <FormField label="Due date">
              <input
                type="date"
                className={inputClass}
                value={form.due_date || ""}
                onChange={set("due_date")}
              />
            </FormField>
            <FormField label="Description" className="sm:col-span-2">
              <textarea className={textareaClass} value={form.description} onChange={set("description")} />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-ink text-white hover:bg-ink/90">
              {saving ? "Saving…" : caseRecord ? "Save changes" : "Create case"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
