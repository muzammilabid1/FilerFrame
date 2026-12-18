"use client";
import { buildHref } from "@/lib/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Plus, Search, Briefcase, ChevronRight } from "lucide-react";
import PageHeader from "@/components/common/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import CaseFormDialog from "@/features/cases/components/CaseFormDialog";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/common/FormField";
import { db, useCollection } from "@/lib/data";
import { CASE_STATUSES } from "@/features/cases/config/statuses";
import { SERVICE_TYPES } from "@/features/cases/config/services";
import { capitalizeInitial, estimateProgress, fmtDate, formatLinkedTitle, isOverdue } from "@/lib/format";

export default function CasesPage() {
  const { data: cases = [], isLoading } = useCollection("cases", db.cases);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [service, setService] = useState("All");
  const [dialogOpen, setDialogOpen] = useState(false);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return cases
      .filter((item) => {
        const matchesTerm =
          !term ||
          [item.title, item.case_id, item.client_name, item.service_type]
            .filter(Boolean)
            .some((value) => value.toLowerCase().includes(term));
        return (
          matchesTerm &&
          (status === "All" || item.status === status) &&
          (service === "All" || item.service_type === service)
        );
      })
      .sort((a, b) => new Date(a.due_date || 0) - new Date(b.due_date || 0));
  }, [cases, search, status, service]);

  return (
    <div>
      <PageHeader
        meta="Case management"
        title="Tax cases"
        description="Every service matter across the practice, with its checklist, documents, requests and internal work attached."
      >
        <Button
          onClick={() => setDialogOpen(true)}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Plus className="h-4 w-4" /> Create case
        </Button>
      </PageHeader>

      <div className="surface mb-4 p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search case, client or case ID…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-2 lg:w-auto">
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className={`${inputClass} lg:w-[160px]`}
            >
              <option value="All">All statuses</option>
              {CASE_STATUSES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select
              value={service}
              onChange={(event) => setService(event.target.value)}
              className={`${inputClass} lg:w-[185px]`}
            >
              <option value="All">All services</option>
              {SERVICE_TYPES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <p className="mb-2 px-1 text-[11.5px] text-muted-foreground">
        {rows.length} cases · sorted by due date
      </p>

      {rows.length === 0 && !isLoading ? (
        <EmptyState
          icon={Briefcase}
          title="No cases match"
          description="Try clearing the filters or create a new case."
        >
          <Button variant="outline" onClick={() => setDialogOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Create case
          </Button>
        </EmptyState>
      ) : (
        <div className="surface overflow-hidden">
          <table className="hidden w-full md:table">
            <thead>
              <tr className="border-b border-border bg-slate-50/60 text-left">
                {["Case", "Service", "Due", "Progress", "Status", ""].map((heading) => (
                  <th
                    key={heading}
                    className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => {
                const progress = estimateProgress(item);
                return (
                  <tr
                    key={item.id}
                    className="group border-b border-border/60 last:border-0 hover:bg-brand-soft/40"
                  >
                    <td className="px-4 py-3">
                      <Link href={buildHref("/cases/$caseId", { caseId: item.id })} className="block min-w-0">
                        <span className="block truncate text-[13px] font-medium text-ink group-hover:text-brand-strong">
                          {formatLinkedTitle(item.title, item.client_name)}
                        </span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {item.case_id} · {capitalizeInitial(item.client_name)} · TY {item.tax_year}
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[11.5px] text-slate-600">{item.service_type}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[11.5px] ${isOverdue(item.due_date, item.status) ? "font-medium text-rose-600" : "text-slate-600"}`}
                      >
                        {fmtDate(item.due_date)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${progress === 100 ? "bg-emerald-500" : "bg-brand"}`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className="num text-[10.5px] text-muted-foreground">{progress}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={isOverdue(item.due_date, item.status) ? "Overdue" : item.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={buildHref("/cases/$caseId", { caseId: item.id })}
                        className="inline-grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-white hover:text-brand-strong"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <ul className="divide-y divide-border md:hidden">
            {rows.map((item) => {
              const progress = estimateProgress(item);
              return (
                <li key={item.id}>
                  <Link href={buildHref("/cases/$caseId", { caseId: item.id })} className="block px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{formatLinkedTitle(item.title, item.client_name)}</p>
                      <StatusBadge status={isOverdue(item.due_date, item.status) ? "Overdue" : item.status} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {item.case_id} · {capitalizeInitial(item.client_name)} · due {fmtDate(item.due_date)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${progress}%` }} />
                      </div>
                      <span className="num text-[10.5px] text-muted-foreground">{progress}%</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <CaseFormDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
