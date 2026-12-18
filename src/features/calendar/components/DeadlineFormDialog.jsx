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
import { DEADLINE_CATEGORIES } from "@/features/calendar/config/categories";
import { capitalizeInitial } from "@/lib/format";

export default function DeadlineFormDialog({ open, onOpenChange, deadline, defaultDate, onSaved }) {
  const { data: clients = [] } = useCollection("clients", db.clients);
  const invalidate = useInvalidate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);

  const blank = useMemo(
    () => ({
      title: "",
      category: "Client Deadline",
      date: defaultDate || new Date().toISOString().slice(0, 10),
      client_id: "",
      kind: "Client specific",
      notes: "",
      reminder: true,
    }),
    [defaultDate],
  );

  useEffect(() => {
    if (!open) return;
    setForm(
      deadline
        ? { ...blank, ...deadline }
        : {
            ...blank,
          },
    );
  }, [open, deadline, blank]);

  if (!form) return null;

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const client = clients.find((item) => item.id === form.client_id);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.title.trim() || saving) return;
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      category: form.category,
      date: form.date,
      client_id: form.client_id,
      client_name: client?.name || "",
      kind: form.kind,
      notes: form.notes,
      reminder: form.reminder,
    };

    if (deadline) {
      await db.deadlines.update(deadline.id, payload);
      toast.success("Deadline updated");
    } else {
      await db.deadlines.create(payload);
      toast.success("Deadline added to the calendar");
    }

    await logActivity({
      action: deadline ? "Deadline updated" : "Deadline added",
      detail: `${payload.title} · ${payload.date}`,
      entity_type: "deadline",
      entity_id: deadline?.id || "",
      client_id: payload.client_id,
      client_name: payload.client_name,
    });

    invalidate(["deadlines", "activity"]);
    setSaving(false);
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{deadline ? "Edit deadline" : "Add deadline"}</DialogTitle>
          <DialogDescription>
            Confirm statutory due dates against the current law before relying on them.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <FormField label="Title" required>
            <input
              className={inputClass}
              value={form.title}
              onChange={set("title")}
              placeholder="e.g. Sales tax return for September"
            />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Category">
              <select className={inputClass} value={form.category} onChange={set("category")}>
                {DEADLINE_CATEGORIES.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Date">
              <input type="date" className={inputClass} value={form.date} onChange={set("date")} />
            </FormField>
            <FormField label="Client">
              <select className={inputClass} value={form.client_id} onChange={set("client_id")}>
                <option value="">Firm-wide</option>
                {clients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {capitalizeInitial(item.name)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Deadline kind">
              <select className={inputClass} value={form.kind} onChange={set("kind")}>
                <option>Illustrative statutory</option>
                <option>Client specific</option>
                <option>Internal</option>
              </select>
            </FormField>
            <FormField label="Reminder">
              <select
                className={inputClass}
                value={form.reminder ? "yes" : "no"}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    reminder: event.target.value === "yes",
                  }))
                }
              >
                <option value="yes">Remind the team</option>
                <option value="no">No reminder</option>
              </select>
            </FormField>
          </div>
          <FormField label="Notes">
            <textarea className={textareaClass} value={form.notes} onChange={set("notes")} />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-ink text-white hover:bg-ink/90">
              {saving ? "Saving…" : deadline ? "Save deadline" : "Add deadline"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
