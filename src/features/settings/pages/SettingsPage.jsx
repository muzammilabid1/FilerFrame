"use client";

import { useEffect, useState } from "react";
import { Building2, CircleAlert, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import PageHeader from "@/components/common/PageHeader";
import SectionCard from "@/components/common/SectionCard";
import { Button } from "@/components/ui/button";
import { inputClass, textareaClass } from "@/components/common/FormField";
import { db, updateWorkspace, useCollection, useInvalidate, useWorkspace } from "@/lib/data";

const emptyFirm = {
  firm_name: "",
  tagline: "",
  address: "",
  city: "",
  ntn: "",
  email: "",
  phone: "",
  default_tax_year: String(new Date().getFullYear()),
  disclaimer: "",
};

export default function SettingsPage() {
  const { data: firmRecords = [] } = useCollection("firm", db.firm);
  const { data: workspace } = useWorkspace();
  const invalidate = useInvalidate();
  const firm = firmRecords[0];
  const [form, setForm] = useState(emptyFirm);
  const [practiceName, setPracticeName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPracticeName(workspace?.name || "");
  }, [workspace?.name]);

  useEffect(() => {
    if (firm) setForm({ ...emptyFirm, ...firm });
  }, [firm?.id]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const saveSettings = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const firmPayload = { ...form, firm_name: practiceName.trim() };
      await updateWorkspace({ name: practiceName.trim() });
      if (firm) await db.firm.update(firm.id, firmPayload);
      else await db.firm.create(firmPayload);
      await invalidate(["workspace", "firm"]);
      toast.success("Practice settings saved");
    } catch (error) {
      toast.error(error.message || "Practice settings could not be saved");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        meta="Practice configuration"
        title="Settings"
        description="Update your practice name and the contact details shown on workpapers."
      >
        <Button
          onClick={saveSettings}
          disabled={saving || !practiceName.trim()}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save settings"}
        </Button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          <SectionCard title="Practice profile" subtitle="Workspace name and basic identity">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Practice name</span>
                <input
                  value={practiceName}
                  onChange={(event) => setPracticeName(event.target.value)}
                  className={inputClass}
                  maxLength={120}
                  required
                />
              </label>
            </div>
          </SectionCard>

          <SectionCard
            title="Professional details"
            subtitle="Optional information for reports and client communications"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Tagline</span>
                <input value={form.tagline || ""} onChange={set("tagline")} className={inputClass} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">City</span>
                <input value={form.city || ""} onChange={set("city")} className={inputClass} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">NTN</span>
                <input value={form.ntn || ""} onChange={set("ntn")} className={inputClass} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Email</span>
                <input type="email" value={form.email || ""} onChange={set("email")} className={inputClass} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Phone</span>
                <input value={form.phone || ""} onChange={set("phone")} className={inputClass} />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Address</span>
                <input value={form.address || ""} onChange={set("address")} className={inputClass} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">
                  Default tax year
                </span>
                <select
                  value={form.default_tax_year || ""}
                  onChange={set("default_tax_year")}
                  className={inputClass}
                >
                  {[2024, 2025, 2026, 2027, 2028].map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Workpaper note</span>
                <textarea
                  value={form.disclaimer || ""}
                  onChange={set("disclaimer")}
                  className={`${textareaClass} min-h-[64px]`}
                  placeholder="Optional note printed on internal workpapers"
                />
              </label>
            </div>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title="Workspace data" subtitle="Records are scoped to your signed-in practice">
            <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p className="text-[11.5px] leading-relaxed text-slate-600">
                Client, case, task and document records belong to this solo lawyer workspace.
              </p>
            </div>
          </SectionCard>

          <SectionCard
            title="Current limitations"
            subtitle="These areas still need implementation before production use"
          >
            <ul className="space-y-2">
              {[
                "The app does not submit tax returns, payments or documents to FBR IRIS.",
                "This version is for one lawyer. Employee accounts and shared team access are not available yet.",
                "Email verification codes are implemented; configure Resend to deliver them. Multi-factor authentication and automated WhatsApp delivery are not available yet.",
                "AI extracted values must be checked by a professional before use.",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-600"
                >
                  <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                  {item}
                </li>
              ))}
            </ul>
          </SectionCard>

          <SectionCard title="Practice identity" subtitle="Shown in the app and generated reports">
            <div className="flex items-center gap-3 rounded-xl border border-border p-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-strong text-white">
                <Building2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-ink">{workspace?.name || practiceName}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {form.city || "Add your city and contact details"}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
