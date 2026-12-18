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
import { PRIORITIES } from "@/lib/constants/priorities";
import { TASK_STATUSES } from "@/features/tasks/config/statuses";
import { capitalizeInitial } from "@/lib/format";

export default function TaskFormDialog({ open, onOpenChange, task, fixedClientId, fixedCaseId, onSaved }) {
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const invalidate = useInvalidate();
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [form, setForm] = useState(null);

  const blank = useMemo(
    () => ({
      title: "",
      description: "",
      client_id: fixedClientId || "",
      case_id: fixedCaseId || "",
      priority: "Medium",
      due_date: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      status: "To Do",
    }),
    [fixedClientId, fixedCaseId],
  );

  useEffect(() => {
    if (!open) return;
    setForm(task ? { ...blank, ...task } : blank);
  }, [open, task, blank]);

  if (!form) return null;

  const set = (key) => (event) => {
    const value = event.target.value;
    setSubmitError("");
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "client_id" && next.case_id) {
        const selectedCase = cases.find((item) => item.id === next.case_id);
        if (selectedCase && selectedCase.client_id !== value) next.case_id = "";
      }
      if (key === "case_id" && value) {
        const selectedCase = cases.find((item) => item.id === value);
        if (selectedCase?.client_id) next.client_id = selectedCase.client_id;
      }
      return next;
    });
  };
  const clientCases = cases.filter((item) => !form.client_id || item.client_id === form.client_id);
  const client = clients.find((item) => item.id === form.client_id);
  const relatedCase = clientCases.find((item) => item.id === form.case_id);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.title.trim() || saving) return;
    if (form.client_id && !client) {
      setSubmitError("That client is no longer available in this practice. Please choose a client again.");
      return;
    }
    if (form.case_id && !relatedCase) {
      setSubmitError("That case is not linked to the selected client. Please choose the case again.");
      return;
    }
    setSaving(true);
    setSubmitError("");
    const payload = {
      title: form.title.trim(),
      description: form.description,
      client_id: form.client_id,
      client_name: client?.name || "",
      case_id: form.case_id,
      case_title: relatedCase?.title || "",
      priority: form.priority,
      due_date: form.due_date,
      status: form.status,
      completed_date: form.status === "Completed" ? new Date().toISOString().slice(0, 10) : "",
    };

    try {
      if (task) await db.tasks.update(task.id, payload);
      else await db.tasks.create(payload);
    } catch (error) {
      const message = error.message?.includes("related record could not be found")
        ? "The selected client or case is no longer available in this practice. Please reselect it."
        : error.message || "The task could not be saved. Please try again.";
      setSubmitError(message);
      setSaving(false);
      return;
    }

    toast.success(task ? "Task updated" : "Task created");
    try {
      await logActivity({
        action: task ? "Task updated" : "Task created",
        detail: payload.title,
        entity_type: "task",
        entity_id: task?.id || "",
        client_id: payload.client_id,
        client_name: payload.client_name,
        case_id: relatedCase?.id || "",
      });
    } catch {
      toast.warning("Task saved, but the activity history could not be updated");
    }

    invalidate(["tasks", "activity"]);
    setSaving(false);
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "Add task"}</DialogTitle>
          <DialogDescription>Track work for this practice, client, or case.</DialogDescription>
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
            <FormField label="Task title" className="sm:col-span-2" required>
              <input
                className={inputClass}
                value={form.title}
                onChange={set("title")}
                placeholder="e.g. Review bank statements for reconciliation"
              />
            </FormField>
            <FormField label="Client">
              <select className={inputClass} value={form.client_id} onChange={set("client_id")}>
                <option value="">No client</option>
                {clients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {capitalizeInitial(item.name)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Related case">
              <select className={inputClass} value={form.case_id} onChange={set("case_id")}>
                <option value="">No case</option>
                {clientCases.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.case_id} · {item.service_type}
                  </option>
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
            <FormField label="Due date">
              <input
                type="date"
                className={inputClass}
                value={form.due_date || ""}
                onChange={set("due_date")}
              />
            </FormField>
            <FormField label="Status">
              <select className={inputClass} value={form.status} onChange={set("status")}>
                {TASK_STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Details" className="sm:col-span-2">
              <textarea className={textareaClass} value={form.description} onChange={set("description")} />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-ink text-white hover:bg-ink/90">
              {saving ? "Saving…" : task ? "Save task" : "Add task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
