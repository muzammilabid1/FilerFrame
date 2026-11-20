import { cn } from "@/lib/utils";

export default function PageHeader({ title, description, children, meta, className, artwork }) {
  return (
    <div
      className={cn(
        "page-header relative mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {meta && (
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-gradient-to-r from-brand-soft/90 to-brand-soft px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-strong shadow-sm">
            {meta}
          </div>
        )}
        <h2 className="max-w-[760px] font-heading text-[28px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[38px]">
          {title}
        </h2>
        {description && (
          <p className="mt-3 max-w-3xl text-[14px] leading-[1.8] text-muted-foreground">{description}</p>
        )}
      </div>
      {artwork && (
        <div
          aria-hidden="true"
          className="page-header-art pointer-events-none absolute right-[230px] top-1/2 hidden -translate-y-1/2 2xl:block"
        >
          {artwork}
        </div>
      )}
      {children && <div className="relative z-10 flex flex-wrap items-center gap-2.5">{children}</div>}
    </div>
  );
}
