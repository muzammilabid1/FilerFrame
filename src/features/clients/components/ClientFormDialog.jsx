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
import { Alert, AlertDescription } from "@/components/ui/alert";
import FormField, { inputClass, textareaClass } from "@/components/common/FormField";
import { db, logActivity, useInvalidate } from "@/lib/data";
import { clientSaveErrorMessage, saveClient } from "@/features/clients/services/save-client";

const empty = {
  name: "",
  client_type: "Individual",
  profession: "",
  city: "",
  address: "",
  phone: "",
  whatsapp: "",
  email: "",
  ntn: "",
  cnic: "",
  status: "Active",
  notes: "",
};

export default function ClientFormDialog({ open, onOpenChange, client, onSaved }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const invalidate = useInvalidate();

  useEffect(() => {
    if (open) {
      setSaveError("");
      setForm(client ? { ...empty, ...client } : empty);
    }
  }, [open, client]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || saving) return;
    setSaving(true);
    setSaveError("");
    const payload = {
      name: form.name.trim(),
      client_type: form.client_type,
      profession: form.profession,
      city: form.city,
      address: form.address,
      phone: form.phone,
      whatsapp: form.whatsapp || form.phone,
      email: form.email,
      ntn: form.ntn,
      cnic: form.cnic,
      status: form.status,
      notes: form.notes,
    };

    let result;
    try {
      result = await saveClient(payload, client?.id, {
        clients: db.clients,
        logActivity,
      });
    } catch (error) {
      const message = clientSaveErrorMessage(error);
      setSaveError(message);
      toast.error(message);
      return;
    } finally {
      setSaving(false);
    }

    toast.success(client ? "Client updated" : "Client added to the practice");
    if (result.activityError) {
      toast.warning("Client saved, but the activity entry could not be recorded.");
    }
    invalidate(["clients", "activity"]).catch(() => {
      toast.warning("Client saved. Refresh the page to reload the client list.");
    });
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{client ? "Edit client" : "Add client"}</DialogTitle>
          <DialogDescription>
            Client details are saved to your practice workspace. Only add information you are authorized to
            store.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          {saveError && (
            <Alert variant="destructive">
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label={form.client_type === "Business" ? "Business name" : "Full name"} required>
              <input
                className={inputClass}
                value={form.name}
                onChange={set("name")}
                placeholder="e.g. Ahmed Khan"
              />
            </FormField>
            <FormField label="Client type">
              <select className={inputClass} value={form.client_type} onChange={set("client_type")}>
                <option>Individual</option>
                <option>Business</option>
              </select>
            </FormField>
            <FormField label="Profession / business type">
              <input
                className={inputClass}
                value={form.profession}
                onChange={set("profession")}
                placeholder="e.g. Salaried professional"
              />
            </FormField>
            <FormField label="City">
              <input
                className={inputClass}
                value={form.city}
                onChange={set("city")}
                placeholder="e.g. Karachi"
              />
            </FormField>
            <FormField label="Phone">
              <input
                className={inputClass}
                value={form.phone}
                onChange={set("phone")}
                placeholder="+92 3xx xxxxxxx"
              />
            </FormField>
            <FormField label="WhatsApp number">
              <input
                className={inputClass}
                value={form.whatsapp}
                onChange={set("whatsapp")}
                placeholder="Defaults to phone number"
              />
            </FormField>
            <FormField label="Email">
              <input
                className={inputClass}
                value={form.email}
                onChange={set("email")}
                placeholder="name@example.pk"
              />
            </FormField>
            <FormField label="NTN">
              <input
                className={inputClass}
                value={form.ntn}
                onChange={set("ntn")}
                placeholder="1234-5678-9"
              />
            </FormField>
            <FormField label="CNIC (masked)">
              <input
                className={inputClass}
                value={form.cnic}
                onChange={set("cnic")}
                placeholder="42101-•••••••-7"
              />
            </FormField>
            <FormField label="Client status">
              <select className={inputClass} value={form.status} onChange={set("status")}>
                <option>Active</option>
                <option>Onboarding</option>
                <option>Archived</option>
              </select>
            </FormField>
            <FormField label="Address" className="sm:col-span-2">
              <input className={inputClass} value={form.address} onChange={set("address")} />
            </FormField>
            <FormField label="Notes" className="sm:col-span-2">
              <textarea className={textareaClass} value={form.notes} onChange={set("notes")} />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-ink text-white hover:bg-ink/90">
              {saving ? "Saving…" : client ? "Save changes" : "Add client"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
