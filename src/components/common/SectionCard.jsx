import { cn } from "@/lib/utils";

export default function SectionCard({ title, subtitle, action, children, className, bodyClassName }) {
  return (
    <section className={cn("section-card surface surface-hover animate-rise overflow-hidden", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 border-b border-border/70 bg-gradient-to-r from-white via-white to-brand-soft/45 px-5 py-5.5 sm:px-7 sm:py-6">
          <div className="min-w-0">
            {title && <h3 className="font-heading text-[15px] font-semibold text-ink">{title}</h3>}
            {subtitle && <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn("p-5 sm:p-7 lg:p-8", bodyClassName)}>{children}</div>
    </section>
  );
}
