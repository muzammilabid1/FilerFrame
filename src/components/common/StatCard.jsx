import { cn } from "@/lib/utils";

export default function StatCard({ icon: Icon, label, value, hint, tone = "brand", action }) {
  const tones = {
    brand: "bg-brand-soft text-brand-strong",
    slate: "bg-slate-100 text-slate-600",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-600",
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
  };

  return (
    <div className="stat-card surface surface-hover animate-rise p-5 sm:p-6">
      <div className="relative z-[1] flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
          <p className="num mt-3 font-heading text-[29px] font-semibold leading-none text-ink">{value}</p>
          {hint && <p className="mt-2 truncate text-[12px] text-muted-foreground">{hint}</p>}
        </div>
        {Icon && (
          <span
            className={cn(
              "grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1 ring-inset ring-white/70 shadow-sm",
              tones[tone] || tones.brand,
            )}
          >
            <Icon className="h-4 w-4" strokeWidth={2} />
          </span>
        )}
        {action}
      </div>
    </div>
  );
}
