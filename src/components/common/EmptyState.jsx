import { FileQuestion } from "lucide-react";
import { cn } from "@/lib/utils";

export default function EmptyState({ icon: Icon = FileQuestion, title, description, children, className }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/55 px-6 py-12 text-center",
        className,
      )}
    >
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand-strong ring-1 ring-brand/10">
        <Icon className="h-5 w-5" strokeWidth={1.8} />
      </span>
      <p className="mt-3 font-heading text-[14px] font-semibold text-ink">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted-foreground">{description}</p>
      )}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
