"use client";
import { useMemo, useState } from "react";

import { Scale, Plus, Trash2, Save, Info, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import SectionCard from "@/components/common/SectionCard";
import StatusBadge from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { inputClass, textareaClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate } from "@/lib/data";
import { capitalizeInitial, fmtDate, pkr } from "@/lib/format";

const blank = {
  client_id: "",
  tax_year: "2026",
  opening_assets: "",
  opening_liabilities: "",
  closing_assets: "",
  closing_liabilities: "",
  reported_income: "",
  personal_expenses: "",
  adjustments: [],
  explanation: "",
};

const toNumber = (value) => Number(String(value).replace(/[^\d.-]/g, "")) || 0;

export default function WealthPage() {
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: reconciliations = [] } = useCollection("reconciliations", db.reconciliations);
  const invalidate = useInvalidate();
  const [form, setForm] = useState(blank);
  const [savedId, setSavedId] = useState(null);
  const [saving, setSaving] = useState(false);

  const figures = useMemo(() => {
    const openingNet = toNumber(form.opening_assets) - toNumber(form.opening_liabilities);
    const closingNet = toNumber(form.closing_assets) - toNumber(form.closing_liabilities);
    const change = closingNet - openingNet;
    const adjustments = (form.adjustments || []).reduce((sum, item) => sum + toNumber(item.amount), 0);
    const explained = toNumber(form.reported_income) + adjustments - toNumber(form.personal_expenses);
    const unexplained = change - explained;
    return {
      openingNet,
      closingNet,
      change,
      adjustments,
      explained,
      unexplained,
    };
  }, [form]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const setAdjustment = (index, key, value) =>
    setForm((current) => ({
      ...current,
      adjustments: current.adjustments.map((item, position) =>
        position === index ? { ...item, [key]: key === "amount" ? toNumber(value) : value } : item,
      ),
    }));

  const save = async () => {
    if (!form.client_id) {
      toast.error("Select a client first");
      return;
    }
    const amountFields = [
      "opening_assets",
      "opening_liabilities",
      "closing_assets",
      "closing_liabilities",
      "reported_income",
      "personal_expenses",
    ];
    if (amountFields.some((field) => form[field] === "" || !Number.isFinite(Number(form[field])))) {
      toast.error("Enter each wealth and income figure; use 0 when a figure is genuinely zero.");
      return;
    }
    setSaving(true);
    const client = clients.find((item) => item.id === form.client_id);
    const payload = {
      client_id: form.client_id,
      client_name: client?.name || "",
      tax_year: form.tax_year,
      opening_assets: toNumber(form.opening_assets),
      opening_liabilities: toNumber(form.opening_liabilities),
      closing_assets: toNumber(form.closing_assets),
      closing_liabilities: toNumber(form.closing_liabilities),
      reported_income: toNumber(form.reported_income),
      personal_expenses: toNumber(form.personal_expenses),
      adjustments: form.adjustments,
      explanation: form.explanation,
      status: figures.unexplained === 0 ? "Explained" : "Draft",
    };

    if (savedId) {
      await db.reconciliations.update(savedId, payload);
    } else {
      const created = await db.reconciliations.create(payload);
      setSavedId(created.id);
    }
    await logActivity({
      action: "Wealth reconciliation saved",
      detail: `${client?.name} · TY ${form.tax_year} · unexplained ${pkr(figures.unexplained)}`,
      entity_type: "client",
      client_id: form.client_id,
      client_name: client?.name || "",
    });
    invalidate(["reconciliations", "activity"]);
    setSaving(false);
    toast.success("Reconciliation worksheet saved");
  };

  const loadRecord = (record) => {
    setSavedId(record.id);
    setForm({
      client_id: record.client_id,
      tax_year: record.tax_year,
      opening_assets: record.opening_assets,
      opening_liabilities: record.opening_liabilities,
      closing_assets: record.closing_assets,
      closing_liabilities: record.closing_liabilities,
      reported_income: record.reported_income,
      personal_expenses: record.personal_expenses,
      adjustments: record.adjustments?.length ? record.adjustments : blank.adjustments,
      explanation: record.explanation || "",
    });
  };

  const reset = () => {
    setSavedId(null);
    setForm(blank);
  };

  const discrepancy = figures.unexplained !== 0;

  return (
    <div>
      <PageHeader
        meta="Financial worksheet"
        title="Wealth reconciliation"
        description="Compare opening and closing net wealth against reported income and documented adjustments, and see the arithmetic live."
      >
        <Button variant="outline" onClick={reset} className="h-9 gap-1.5 text-[13px]">
          <RotateCcw className="h-3.5 w-3.5" /> New worksheet
        </Button>
        <Button
          onClick={save}
          disabled={saving}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save worksheet"}
        </Button>
      </PageHeader>

      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p className="text-[11.5px] leading-relaxed text-sky-900">
          <span className="font-semibold">Simplified worksheet.</span> The arithmetic below is not an
          officially verified FBR wealth reconciliation and is not a substitute for professional judgement.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          <SectionCard title="Client and year">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Client</span>
                <select value={form.client_id} onChange={set("client_id")} className={inputClass}>
                  <option value="">Select client</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {capitalizeInitial(client.name)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Tax year</span>
                <select value={form.tax_year} onChange={set("tax_year")} className={inputClass}>
                  {["2024", "2025", "2026"].map((year) => (
                    <option key={year}>{year}</option>
                  ))}
                </select>
              </label>
            </div>
          </SectionCard>

          <SectionCard title="Wealth position" subtitle="Enter the figures from the client's statements">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["opening_assets", "Opening assets"],
                ["opening_liabilities", "Opening liabilities"],
                ["closing_assets", "Closing assets"],
                ["closing_liabilities", "Closing liabilities"],
                ["reported_income", "Reported income"],
                ["personal_expenses", "Personal expenses / drawings"],
              ].map(([key, label]) => (
                <label key={key} className="block">
                  <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">{label}</span>
                  <input
                    type="number"
                    value={form[key]}
                    onChange={set(key)}
                    className={`${inputClass} num text-right`}
                  />
                </label>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Supported adjustments"
            subtitle="Gifts, inheritance, loans or other documented movements"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setForm((current) => ({
                    ...current,
                    adjustments: [...current.adjustments, { label: "", amount: 0, note: "" }],
                  }))
                }
                className="h-8 gap-1 text-[12px]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            }
          >
            <div className="space-y-2">
              {(form.adjustments || []).map((item, index) => (
                <div key={index} className="grid grid-cols-1 gap-2 sm:grid-cols-[1.4fr_1fr_1.4fr_auto]">
                  <input
                    value={item.label}
                    onChange={(event) => setAdjustment(index, "label", event.target.value)}
                    placeholder="Adjustment description"
                    className={`${inputClass} text-[12px]`}
                  />

                  <input
                    type="number"
                    value={item.amount}
                    onChange={(event) => setAdjustment(index, "amount", event.target.value)}
                    className={`${inputClass} num text-right text-[12px]`}
                  />

                  <input
                    value={item.note || ""}
                    onChange={(event) => setAdjustment(index, "note", event.target.value)}
                    placeholder="Supporting evidence"
                    className={`${inputClass} text-[12px]`}
                  />

                  <button
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        adjustments: current.adjustments.filter((_, position) => position !== index),
                      }))
                    }
                    className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                    aria-label="Remove adjustment"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {!(form.adjustments || []).length && (
                <p className="text-[12px] text-muted-foreground">No adjustments added.</p>
              )}
            </div>
          </SectionCard>

          <SectionCard
            title="Explanation and evidence"
            subtitle="Record how any difference will be supported"
          >
            <textarea
              value={form.explanation}
              onChange={set("explanation")}
              className={`${textareaClass} min-h-[110px]`}
              placeholder="e.g. Increase explained by documented gift from father (PKR 300,000) and profit on bank deposits."
            />
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title="Computation" subtitle="Updates as you type">
            <dl className="space-y-2.5">
              {[
                ["Opening net wealth", pkr(figures.openingNet), "text-ink"],
                ["Closing net wealth", pkr(figures.closingNet), "text-ink"],
                [
                  "Change in net wealth",
                  pkr(figures.change),
                  figures.change >= 0 ? "text-ink" : "text-rose-600",
                ],
                ["Reported income", pkr(toNumber(form.reported_income)), "text-slate-600"],
                ["Add: supported adjustments", pkr(figures.adjustments), "text-slate-600"],
                ["Less: personal expenses", `(${pkr(toNumber(form.personal_expenses))})`, "text-slate-600"],
                ["Explained amount", pkr(figures.explained), "text-emerald-700"],
              ].map(([label, value, className]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-3 border-b border-border/60 pb-2 last:border-0"
                >
                  <dt className="text-[12px] text-slate-600">{label}</dt>
                  <dd className={`num text-[12.5px] font-medium ${className}`}>{value}</dd>
                </div>
              ))}
            </dl>

            <div
              className={`mt-4 rounded-xl border p-4 ${
                discrepancy ? "border-rose-200 bg-rose-50" : "border-emerald-200 bg-emerald-50"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                    Unexplained difference
                  </p>
                  <p
                    className={`num mt-1 font-heading text-[22px] font-semibold ${discrepancy ? "text-rose-700" : "text-emerald-700"}`}
                  >
                    {pkr(figures.unexplained)}
                  </p>
                </div>
                <Scale className={`h-6 w-6 ${discrepancy ? "text-rose-400" : "text-emerald-500"}`} />
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-600">
                {discrepancy
                  ? "The change in net wealth is not fully supported by the declared income, adjustments and expenses. Add an explanation or supporting document before finalising."
                  : "The change in net wealth is fully supported by the recorded figures."}
              </p>
            </div>
          </SectionCard>

          <SectionCard title="Saved worksheets" subtitle="Saved client worksheets" bodyClassName="p-0">
            {reconciliations.length ? (
              <ul className="divide-y divide-border">
                {reconciliations.map((record) => (
                  <li key={record.id}>
                    <button
                      onClick={() => loadRecord(record)}
                      className="flex w-full items-center gap-2 px-4 py-3 text-left hover:bg-slate-50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium text-ink">{capitalizeInitial(record.client_name)}</p>
                        <p className="text-[10.5px] text-muted-foreground">
                          TY {record.tax_year} · saved {fmtDate(record.created_date)}
                        </p>
                      </div>
                      <StatusBadge status={record.status} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-center text-[12px] text-muted-foreground">
                No worksheets saved yet.
              </p>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
