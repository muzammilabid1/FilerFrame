import { useEffect, useState } from "react";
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
import { db, logActivity, useInvalidate } from "@/lib/data";

// Edits the wording and deadline of an existing request. Requested items and any
// files already received are left untouched.
export default function RequestEditDialog({ open, onOpenChange, request }) {
  const invalidate = useInvalidate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", message: "", due_date: "" });

  useEffect(() => {
    if (!open || !request) return;
    setForm({
      title: request.title || "",
      message: request.message || "",
      due_date: request.due_date || "",
    });
  }, [open, request?.id]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    if (!request || saving) return;
    setSaving(true);
    await db.requests.update(request.id, {
      title: form.title.trim() || request.title,
      message: form.message,
      due_date: form.due_date,
    });
    await logActivity({
      action: "Document request edited",
      detail: `${form.title.trim() || request.title} · deadline ${form.due_date || "unchanged"}`,
      entity_type: "request",
      entity_id: request.id,
      client_id: request.client_id,
      client_name: request.client_name,
      case_id: request.case_id,
    });
    invalidate(["requests", "activity"]);
    setSaving(false);
    onOpenChange(false);
    toast.success("Request updated — received files were preserved");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit document request</DialogTitle>
          <DialogDescription>
            Wording and deadline only. Requested items, client answers and files already received stay as they
            are.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <FormField label="Request title" required>
            <input className={inputClass} value={form.title} onChange={set("title")} />
          </FormField>
          <FormField label="Reply needed by">
            <input type="date" className={inputClass} value={form.due_date} onChange={set("due_date")} />
          </FormField>
          <FormField label="Message to the client">
            <textarea className={textareaClass} value={form.message} onChange={set("message")} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-ink text-white hover:bg-ink/90">
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
