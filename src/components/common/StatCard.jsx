import { cn } from "@/lib/utils";

export default function StatCard({ icon: Icon, label, value, hint, tone = "brand", action }) {
  const tones = {
    brand: "bg-brand-soft text-brand-strong",
    slate: "bg-muted text-muted-foreground",
    amber: "bg-warning-soft text-warning-foreground",
    rose: "bg-error-soft text-error-foreground",
    indigo: "bg-info-soft text-info-foreground",
    emerald: "bg-success-soft text-success-foreground",
  };

  return (
    <div className="stat-card surface surface-hover animate-rise p-4 sm:p-6">
      <div className="relative z-[1] flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="break-words text-[11px] font-medium leading-snug text-muted-foreground">{label}</p>
          <p className="num mt-3 font-heading text-[29px] font-semibold leading-none text-ink">{value}</p>
          {hint && <p className="mt-2 line-clamp-2 text-[12px] leading-4 text-muted-foreground">{hint}</p>}
        </div>
        {Icon && (
          <span
            className={cn(
              "stat-card-icon grid h-11 w-11 shrink-0 place-items-center rounded-[1.1rem] ring-1 ring-inset ring-white/70",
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
