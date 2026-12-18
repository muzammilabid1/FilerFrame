import { CalendarClock, ShieldCheck } from "lucide-react";
import { capitalizeInitial, fmtDate } from "@/lib/format";

export default function PortalHeader({ portal }) {
  const { practice, counts } = portal;
  const percent = counts.total ? Math.round((counts.submitted / counts.total) * 100) : 0;

  return (
    <header className="surface overflow-hidden">
      <div className="bg-ink px-5 py-6 text-white sm:px-7">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/55">
          Secure client document portal
        </p>
        <h1 className="mt-1.5 font-heading text-[20px] font-semibold leading-tight text-white sm:text-[24px]">
          {practice.name}
        </h1>
        <p className="mt-1 text-[12px] text-white/70">
          {practice.lawyer} · {portal.serviceLabel}
          {portal.taxYear ? ` · Tax year ${portal.taxYear}` : ""}
        </p>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/80">
          <ShieldCheck className="h-3.5 w-3.5" /> Personal link. Please do not forward it.
        </span>
      </div>

      <div className="grid gap-4 px-5 py-5 sm:grid-cols-3 sm:px-7">
        <div>
          <p className="label-xs">Prepared for</p>
          <p className="mt-1 font-heading text-[14px] font-semibold text-ink">{capitalizeInitial(portal.clientName)}</p>
        </div>
        <div>
          <p className="label-xs">Please submit by</p>
          <p className="mt-1 inline-flex items-center gap-1.5 font-heading text-[14px] font-semibold text-ink">
            <CalendarClock className="h-3.5 w-3.5 text-brand-strong" />
            {portal.dueDate ? fmtDate(portal.dueDate) : "No deadline set"}
          </p>
        </div>
        <div>
          <p className="label-xs">Submitted</p>
          <p className="num mt-1 font-heading text-[14px] font-semibold text-ink">
            {counts.submitted} of {counts.total}
          </p>
        </div>
      </div>

      <div className="px-5 pb-5 sm:px-7">
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-brand transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          {counts.remaining
            ? `${counts.remaining} required item${counts.remaining === 1 ? "" : "s"} still outstanding.`
            : "Everything requested has been received. Thank you."}
        </p>
      </div>
    </header>
  );
}
