import { useState } from "react";
import { Check, X, Ban, PencilLine, Plus } from "lucide-react";
import { inputClass } from "@/components/common/FormField";
import { Button } from "@/components/ui/button";
import { MAX_REVIEW_FIELDS } from "@/features/ai-reader/lib/extraction";

const CONFIDENCE_CLASS = {
  High: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Medium: "bg-amber-50 text-amber-700 ring-amber-200",
  Low: "bg-rose-50 text-rose-700 ring-rose-200",
  Manual: "bg-violet-50 text-violet-700 ring-violet-200",
};

const ACTIONS = [
  {
    status: "Approved",
    label: "Approve",
    icon: Check,
    active: "bg-emerald-500 text-white",
    idle: "hover:bg-emerald-50 hover:text-emerald-600",
  },
  {
    status: "Corrected",
    label: "Correct",
    icon: PencilLine,
    active: "bg-sky-500 text-white",
    idle: "hover:bg-sky-50 hover:text-sky-600",
  },
  {
    status: "Not Applicable",
    label: "Not applicable",
    icon: Ban,
    active: "bg-slate-500 text-white",
    idle: "hover:bg-slate-100 hover:text-slate-600",
  },
  {
    status: "Rejected",
    label: "Reject",
    icon: X,
    active: "bg-rose-500 text-white",
    idle: "hover:bg-rose-50 hover:text-rose-600",
  },
];

export default function ExtractionReviewTable({ fields, onDecide, onCorrect, onAddField, readOnly = false }) {
  const [adding, setAdding] = useState(false);
  const [newField, setNewField] = useState({ label: "", value: "", source_page: "", required: true });
  const [addError, setAddError] = useState("");

  const submitField = (event) => {
    event.preventDefault();
    const label = newField.label.trim();
    const value = newField.value.trim();
    if (!label || !value) {
      setAddError("Enter both a field name and its value.");
      return;
    }
    if (fields.some((field) => field.label.trim().toLowerCase() === label.toLowerCase())) {
      setAddError("A field with this name already exists.");
      return;
    }
    if (fields.length >= MAX_REVIEW_FIELDS) {
      setAddError(`A review can contain at most ${MAX_REVIEW_FIELDS} fields.`);
      return;
    }
    onAddField({ ...newField, label, value });
    setNewField({ label: "", value: "", source_page: "", required: true });
    setAddError("");
    setAdding(false);
  };

  return (
    <div>
      {!readOnly && (
        <div className="mb-2 flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={fields.length >= MAX_REVIEW_FIELDS}
            onClick={() => setAdding((value) => !value)}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add a missed field
          </Button>
        </div>
      )}
      {adding && !readOnly && (
        <form
          onSubmit={submitField}
          className="mb-3 grid gap-3 rounded-xl border border-brand/20 bg-brand-soft/20 p-3 sm:grid-cols-2"
        >
          <p className="text-[11px] text-slate-600 sm:col-span-2">
            Enter the value as printed. The field is marked as manually added and still needs a review
            decision.
          </p>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-600">Field name</span>
            <input
              autoFocus
              value={newField.label}
              onChange={(event) => setNewField((current) => ({ ...current, label: event.target.value }))}
              className={inputClass}
              placeholder="e.g. Tax year"
              maxLength={120}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-600">Value from the document</span>
            <input
              value={newField.value}
              onChange={(event) => setNewField((current) => ({ ...current, value: event.target.value }))}
              className={inputClass}
              placeholder="Enter the value"
              maxLength={500}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-600">Source page (optional)</span>
            <input
              value={newField.source_page}
              onChange={(event) =>
                setNewField((current) => ({ ...current, source_page: event.target.value }))
              }
              className={inputClass}
              placeholder="e.g. 2"
              maxLength={30}
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-[12px] text-slate-600">
            <input
              type="checkbox"
              checked={newField.required}
              onChange={(event) => setNewField((current) => ({ ...current, required: event.target.checked }))}
              className="h-4 w-4 rounded border-border accent-brand-strong"
            />
            Require a review decision before acceptance
          </label>
          {addError && <p className="text-[11px] text-rose-700 sm:col-span-2">{addError}</p>}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Add field
            </Button>
          </div>
        </form>
      )}
      <div className="mb-3 rounded-xl border border-border bg-slate-50/70 p-3">
        <p className="text-[11px] font-semibold text-ink">What the review actions mean</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 min-[1500px]:grid-cols-4">
          {[
            ["Approve", "I checked this value and it matches the document."],
            ["Correct", "I entered the right value above and want to save my correction."],
            ["Not applicable", "This field does not apply to this document."],
            ["Reject", "This extracted value is wrong; leave it out of the workpaper."],
          ].map(([label, description]) => (
            <p key={label} className="min-w-0 text-[10.5px] leading-relaxed text-slate-600">
              <span className="font-semibold text-ink">{label}:</span> {description}
            </p>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[980px]">
          <thead>
            <tr className="border-b border-border bg-slate-50/70 text-left">
              {["Field", "Extracted value", "Reviewer value", "Source", "Confidence", "Decision"].map(
                (heading) => (
                  <th
                    key={heading}
                    className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500"
                  >
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {fields.map((field) => {
              const corrected = field.status === "Corrected";
              const missing = !!field.missing && !corrected;
              return (
                <tr
                  key={field.label}
                  className={`border-b border-border/60 last:border-0 align-top ${missing && field.required ? "bg-amber-50/40" : ""}`}
                >
                  <td className="px-3 py-2">
                    <p className="text-[12px] font-medium text-ink">{field.label}</p>
                    {field.origin === "manual" && (
                      <p className="mt-0.5 text-[10px] font-medium text-violet-700">Manually added</p>
                    )}
                    <p
                      className={`mt-0.5 text-[10px] font-medium uppercase tracking-[0.06em] ${
                        missing && field.required ? "text-amber-700" : "text-slate-400"
                      }`}
                    >
                      {field.required ? "Review required" : "Optional"}
                      {missing && field.required ? " · not found" : ""}
                    </p>
                  </td>
                  <td className="px-3 py-2">
                    {missing ? (
                      <span className="text-[12px] italic text-amber-700">Not found on the document</span>
                    ) : (
                      <p
                        className={`text-[12px] ${
                          corrected || field.status === "Rejected"
                            ? "text-slate-400 line-through"
                            : "text-slate-700"
                        }`}
                      >
                        {field.original_value || field.value}
                      </p>
                    )}
                    {field.source_label && field.origin !== "manual" && !missing && (
                      <p className="mt-0.5 text-[10px] text-slate-400">printed as “{field.source_label}”</p>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      value={field.corrected_value || ""}
                      onChange={(event) => onCorrect(field.label, event.target.value)}
                      placeholder={missing ? "Enter the value from the file" : "Optional correction"}
                      className={`${inputClass} h-8 text-[12px]`}
                      disabled={readOnly}
                    />
                  </td>
                  <td className="px-3 py-2 text-[11px] text-muted-foreground">{field.source_page || "-"}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ring-1 ring-inset ${
                        CONFIDENCE_CLASS[field.confidence] || CONFIDENCE_CLASS.Low
                      }`}
                    >
                      {field.origin === "manual" ? "Manual" : field.confidence || "Low"}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex min-w-[250px] flex-wrap gap-1.5">
                      {ACTIONS.map((action) => {
                        const Icon = action.icon;
                        const active = field.status === action.status;
                        return (
                          <button
                            key={action.status}
                            type="button"
                            onClick={() => onDecide(field.label, action.status)}
                            disabled={readOnly}
                            title={action.label}
                            aria-label={`${action.label} for ${field.label}`}
                            aria-pressed={active}
                            className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-[10.5px] font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                              active ? action.active : `bg-slate-100 text-slate-600 ${action.idle}`
                            }`}
                          >
                            <Icon className="h-3 w-3 shrink-0" />
                            <span>{action.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
