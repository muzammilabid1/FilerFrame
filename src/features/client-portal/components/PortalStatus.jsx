import { cn } from "@/lib/utils";

const TONES = {
  Requested: "bg-slate-100 text-slate-600 ring-slate-200",
  Uploaded: "bg-sky-50 text-sky-700 ring-sky-200",
  "Under Review": "bg-amber-50 text-amber-700 ring-amber-200",
  Accepted: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "Replacement Required": "bg-rose-50 text-rose-700 ring-rose-200",
  "Not Applicable": "bg-slate-100 text-slate-500 ring-slate-200",
};

export default function PortalStatus({ status, className }) {
  if (!status) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-medium ring-1 ring-inset",
        TONES[status] || TONES.Requested,
        className,
      )}
    >
      {status}
    </span>
  );
}
