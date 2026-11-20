"use client";
// Full-screen card shared by the auth pages; it sets its own color tokens so it stays readable under any theme.
export function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-sky-50/70 to-brand-soft/50 px-5 py-10 text-foreground">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-[1.35rem] bg-gradient-to-br from-primary to-brand-strong shadow-lg shadow-brand/20 ring-1 ring-white/50">
            <Icon className="h-7 w-7 text-primary-foreground" aria-hidden="true" />
          </div>
          <h1 className="text-4xl font-bold tracking-[-0.04em]">{title}</h1>
          {subtitle && <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="rounded-[2rem] border border-white/80 bg-white/95 p-7 text-card-foreground shadow-[0_28px_80px_-42px_rgba(62,43,26,0.32)] ring-1 ring-border/50 sm:p-9">
          {children}
        </div>
        {footer && <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>}
      </div>
    </div>
  );
}
