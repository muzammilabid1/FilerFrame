import { Check, X, Ban, PencilLine } from "lucide-react";
import { inputClass } from "@/components/common/FormField";

const CONFIDENCE_CLASS = {
  High: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Medium: "bg-amber-50 text-amber-700 ring-amber-200",
  Low: "bg-rose-50 text-rose-700 ring-rose-200",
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

export default function ExtractionReviewTable({ fields, onDecide, onCorrect }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[760px]">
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
                  <p
                    className={`mt-0.5 text-[10px] font-medium uppercase tracking-[0.06em] ${
                      missing && field.required ? "text-amber-700" : "text-slate-400"
                    }`}
                  >
                    {field.required ? "Required" : "Optional"}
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
                  {field.source_label && !missing && (
                    <p className="mt-0.5 text-[10px] text-slate-400">printed as “{field.source_label}”</p>
                  )}
                </td>
                <td className="px-3 py-2">
                  <input
                    value={field.corrected_value || ""}
                    onChange={(event) => onCorrect(field.label, event.target.value)}
                    placeholder={missing ? "Enter the value from the file" : "Optional correction"}
                    className={`${inputClass} h-8 text-[12px]`}
                  />
                </td>
                <td className="px-3 py-2 text-[11px] text-muted-foreground">{field.source_page || "—"}</td>
                <td className="px-3 py-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ring-1 ring-inset ${
                      CONFIDENCE_CLASS[field.confidence] || CONFIDENCE_CLASS.Low
                    }`}
                  >
                    {field.confidence || "Low"}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    {ACTIONS.map((action) => {
                      const Icon = action.icon;
                      const active = field.status === action.status;
                      return (
                        <button
                          key={action.status}
                          onClick={() => onDecide(field.label, action.status)}
                          title={action.label}
                          aria-label={`${action.label} — ${field.label}`}
                          className={`grid h-6 w-6 place-items-center rounded ${
                            active ? action.active : `bg-slate-100 text-slate-500 ${action.idle}`
                          }`}
                        >
                          <Icon className="h-3 w-3" />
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
  );
}
