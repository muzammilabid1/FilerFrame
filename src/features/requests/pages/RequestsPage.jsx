"use client";
import { buildHref } from "@/lib/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Plus, Search, Inbox, ChevronRight } from "lucide-react";
import PageHeader from "@/components/common/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import RequestBuilderDialog from "@/features/requests/components/RequestBuilderDialog";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/common/FormField";
import { db, useCollection } from "@/lib/data";
import { capitalizeInitial, fmtDate, formatLinkedTitle, isOverdue } from "@/lib/format";
import { formatRequestTitle } from "@/features/requests/lib/presentation";

export default function RequestsPage() {
  const { data: requests = [] } = useCollection("requests", db.requests);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [dialogOpen, setDialogOpen] = useState(false);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return requests
      .filter((request) => {
        const matchesTerm =
          !term ||
          [request.title, request.client_name, request.case_title]
            .filter(Boolean)
            .some((value) => value.toLowerCase().includes(term));
        return matchesTerm && (status === "All" || request.status === status);
      })
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  }, [requests, search, status]);

  return (
    <div>
      <PageHeader
        meta="Client document requests"
        title="Document requests"
        description="Collect information without asking clients to create an account. Track exactly what has arrived and what is still missing."
      >
        <Button
          onClick={() => setDialogOpen(true)}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Plus className="h-4 w-4" /> New request
        </Button>
      </PageHeader>

      <div className="surface mb-4 p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search client or case…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className={`${inputClass} sm:w-[190px]`}
          >
            <option value="All">All statuses</option>
            {["Draft", "Sent", "Partially Submitted", "Submitted", "Closed"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
      </div>

      {rows.length ? (
        <div className="space-y-2">
          {rows.map((request) => {
            const items = request.items || [];
            const received = items.filter((item) => item.status === "Received").length;
            const percent = items.length ? Math.round((received / items.length) * 100) : 0;
            return (
              <div key={request.id} className="surface p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={buildHref("/requests/$requestId", {
                          requestId: request.id,
                        })}
                        className="truncate text-[13.5px] font-medium text-ink hover:text-brand-strong"
                      >
                        {formatRequestTitle(request.title, request.client_name)}
                      </Link>
                      <StatusBadge status={request.status} />
                      {isOverdue(request.due_date, request.status) && <StatusBadge status="Overdue" />}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                      {capitalizeInitial(request.client_name)} · {formatLinkedTitle(request.case_title, request.client_name) || "No linked case"} · requested{" "}
                      {fmtDate(request.requested_date || request.created_date)} · reply by{" "}
                      {fmtDate(request.due_date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 sm:w-[280px]">
                    <div className="flex-1">
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${percent === 100 ? "bg-emerald-500" : "bg-brand"}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <p className="num mt-1 text-[10.5px] text-muted-foreground">
                        {received}/{items.length} documents received
                      </p>
                    </div>
                    <Link
                      href={buildHref("/requests/$requestId", {
                        requestId: request.id,
                      })}
                      className="inline-grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-brand-strong"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Inbox}
          title="No document requests"
          description="Create a request and preview exactly what the client will see."
        >
          <Button variant="outline" onClick={() => setDialogOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> New request
          </Button>
        </EmptyState>
      )}

      <RequestBuilderDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
