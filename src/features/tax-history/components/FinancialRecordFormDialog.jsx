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
import { db, logActivity, useInvalidate } from "@/lib/data";
import { pkr } from "@/lib/format";

const emptyForm = {
  tax_year: "",
  category: "",
  label: "",
  amount: "",
  source: "",
  detail: "",
  confirmed: false,
};

const commonCategories = ["Income", "Tax", "Assets", "Liabilities", "Expenses", "Deductions", "Other"];

function normalize(value) {
  return String(value || "")
    .trim()
    .toLocaleLowerCase();
}

export default function FinancialRecordFormDialog({ open, onOpenChange, client, records = [] }) {
  const invalidate = useInvalidate();
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const categorySuggestions = useMemo(() => {
    const seen = new Set();
    return [
      ...commonCategories,
      ...records.filter((record) => record.client_id === client?.id).map((record) => record.category),
    ]
      .filter((category) => typeof category === "string" && category.trim())
      .map((category) => category.trim())
      .filter((category) => {
        const key = normalize(category);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [records, client?.id]);

  useEffect(() => {
    if (!open) return;
    setForm(emptyForm);
    setError("");
  }, [open, client?.id]);

  const set = (key) => (event) => {
    const value = key === "confirmed" ? event.target.checked : event.target.value;
    setError("");
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!client || saving) return;

    const taxYear = form.tax_year.trim();
    const category = form.category.trim();
    const label = form.label.trim();
    const source = form.source.trim();
    const amountText = form.amount.trim();
    const amount = Number(amountText);

    if (!/^\d{4}$/.test(taxYear) || Number(taxYear) < 1900) {
      setError("Enter the four-digit tax year, for example 2025.");
      return;
    }
    if (!category || !label || !source || !amountText || !Number.isFinite(amount)) {
      setError("Complete the category, item, amount, and source fields.");
      return;
    }

    const duplicate = records.some(
      (record) =>
        record.client_id === client.id &&
        String(record.tax_year) === taxYear &&
        normalize(record.category) === normalize(category) &&
        normalize(record.label) === normalize(label),
    );
    if (duplicate) {
      setError(
        "This item is already recorded for this client and tax year. Check the existing record before adding another.",
      );
      return;
    }

    setSaving(true);
    setError("");
    try {
      const record = await db.financials.create({
        client_id: client.id,
        client_name: client.name,
        tax_year: taxYear,
        category,
        label,
        amount,
        source,
        detail: form.detail.trim(),
        confirmed: form.confirmed,
      });

      invalidate(["financials"]);
      try {
        await logActivity({
          action: form.confirmed
            ? "Financial record added and confirmed"
            : "Financial record added for review",
          detail: `${label} · TY ${taxYear} · ${pkr(amount)} · Source: ${source}`,
          entity_type: "financial",
          entity_id: record.id,
          client_id: client.id,
          client_name: client.name,
        });
        invalidate(["activity"]);
      } catch {
        toast.warning("The value was saved, but its activity entry could not be recorded.");
      }

      if (form.confirmed) {
        toast.success("Verified value added to the client's tax history.");
      } else {
        toast.success("Value saved under Records to review. Confirm it to include it in comparisons.");
      }
      onOpenChange(false);
    } catch (saveError) {
      setError(saveError.message || "The financial value could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add a tax history value</DialogTitle>
          <DialogDescription>
            Add one figure from a prior return or supporting record for {client?.name || "this client"}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Tax year" required hint="Enter four digits, for example 2025.">
              <input
                className={inputClass}
                inputMode="numeric"
                maxLength={4}
                placeholder="2025"
                value={form.tax_year}
                onChange={set("tax_year")}
                required
              />
            </FormField>
            <FormField
              label="Category"
              required
              hint="Choose a suggestion or type your own category. Suggestions include this client's saved categories."
            >
              <input
                className={inputClass}
                list="financial-record-category-suggestions"
                maxLength={80}
                placeholder="Choose or enter a category"
                value={form.category}
                onChange={set("category")}
                required
              />
              <datalist id="financial-record-category-suggestions">
                {categorySuggestions.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </FormField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Item" required hint="This becomes the Item label in the comparison.">
              <input
                className={inputClass}
                maxLength={120}
                placeholder="Gross salary"
                value={form.label}
                onChange={set("label")}
                required
              />
            </FormField>
            <FormField label="Amount (PKR)" required>
              <input
                className={inputClass}
                type="number"
                step="any"
                placeholder="2300000"
                value={form.amount}
                onChange={set("amount")}
                required
              />
            </FormField>
          </div>

          <FormField
            label="Source record"
            required
            hint="Write where you checked the figure, such as the filed return and page or document name."
          >
            <input
              className={inputClass}
              maxLength={240}
              placeholder="TY 2025 filed return, page 2"
              value={form.source}
              onChange={set("source")}
              required
            />
          </FormField>

          <FormField label="Additional note">
            <textarea
              className={textareaClass}
              maxLength={1000}
              placeholder="Optional context about this figure"
              value={form.detail}
              onChange={set("detail")}
            />
          </FormField>

          <label className="flex items-start gap-2.5 rounded-xl border border-border bg-slate-50 px-3 py-3 text-[12px] leading-relaxed text-slate-700">
            <input
              type="checkbox"
              checked={form.confirmed}
              onChange={set("confirmed")}
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
            />
            <span>I checked this figure against the source record and confirm it for tax history.</span>
          </label>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            If you leave this unchecked, the value is saved for review and stays out of the year comparison
            until confirmed. The source is saved as a note; it does not attach or upload a file.
          </p>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800"
            >
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !client}>
              {saving ? "Saving..." : "Add value"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
