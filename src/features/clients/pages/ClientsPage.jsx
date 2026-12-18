"use client";
import { buildHref } from "@/lib/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Plus, Search, Users, ChevronRight, Archive, Phone } from "lucide-react";
import PageHeader from "@/components/common/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import ClientFormDialog from "@/features/clients/components/ClientFormDialog";
import { Button } from "@/components/ui/button";
import { db, useCollection } from "@/lib/data";
import { capitalizeInitial, initials, fmtDate } from "@/lib/format";
import { inputClass } from "@/components/common/FormField";

export default function ClientsPage() {
  const { data: clients = [], isLoading } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("All");
  const [status, setStatus] = useState("Active");
  const [sort, setSort] = useState("name");
  const [dialogOpen, setDialogOpen] = useState(false);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = clients.filter((client) => {
      const matchesTerm =
        !term ||
        [client.name, client.ntn, client.city, client.profession, client.email]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(term));
      const matchesType = type === "All" || client.client_type === type;
      const matchesStatus = status === "All" || client.status === status;
      return matchesTerm && matchesType && matchesStatus;
    });

    const openCases = (client) =>
      cases.filter((item) => item.client_id === client.id && item.status !== "Completed").length;

    return filtered.sort((a, b) => {
      if (sort === "cases") return openCases(b) - openCases(a);
      if (sort === "recent") return new Date(b.created_date) - new Date(a.created_date);
      return a.name.localeCompare(b.name);
    });
  }, [clients, cases, search, type, status, sort]);

  const openCasesFor = (client) =>
    cases.filter((item) => item.client_id === client.id && item.status !== "Completed").length;

  return (
    <div>
      <PageHeader
        meta="Client management"
        title="Clients"
        description="One directory for individuals and businesses, with their cases, documents and outstanding requests attached."
      >
        <Button
          onClick={() => setDialogOpen(true)}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Plus className="h-4 w-4" /> Add client
        </Button>
      </PageHeader>

      <div className="surface mb-4 p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, NTN, city or email…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-auto">
            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
              className={`${inputClass} lg:w-[120px]`}
            >
              <option value="All">All types</option>
              <option>Individual</option>
              <option>Business</option>
            </select>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className={`${inputClass} lg:w-[130px]`}
            >
              <option value="All">All statuses</option>
              <option>Active</option>
              <option>Onboarding</option>
              <option>Archived</option>
            </select>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className={`${inputClass} lg:w-[150px]`}
            >
              <option value="name">Sort: name</option>
              <option value="recent">Sort: newest</option>
              <option value="cases">Sort: open cases</option>
            </select>
          </div>
        </div>
      </div>

      <p className="mb-2 px-1 text-[11.5px] text-muted-foreground">
        {rows.length} {rows.length === 1 ? "client" : "clients"}
      </p>

      {rows.length === 0 && !isLoading ? (
        <EmptyState
          icon={Users}
          title="No clients match these filters"
          description="Adjust the search or filters, or add a client to your practice."
        >
          <Button variant="outline" onClick={() => setDialogOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Add client
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="surface hidden overflow-hidden md:block">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-slate-50/60 text-left">
                  {["Client", "Type", "City", "Open cases", "Status", "Added", ""].map((heading) => (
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
                {rows.map((client) => (
                  <tr
                    key={client.id}
                    className="group border-b border-border/60 last:border-0 hover:bg-brand-soft/40"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={buildHref("/clients/$clientId", {
                          clientId: client.id,
                        })}
                        className="flex items-center gap-3"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
                          {initials(client.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-medium text-ink group-hover:text-brand-strong">
                            {capitalizeInitial(client.name)}
                          </span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {client.profession || "-"}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[12px] text-slate-600">{client.client_type}</td>
                    <td className="px-4 py-3 text-[12px] text-slate-600">{client.city || "-"}</td>
                    <td className="px-4 py-3">
                      <span className="num text-[12.5px] font-medium text-ink">{openCasesFor(client)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={client.status} />
                    </td>
                    <td className="px-4 py-3 text-[11.5px] text-muted-foreground">
                      {fmtDate(client.date_added)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={buildHref("/clients/$clientId", {
                          clientId: client.id,
                        })}
                        className="inline-grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-white hover:text-brand-strong"
                        aria-label={`Open ${capitalizeInitial(client.name)}`}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 md:hidden">
            {rows.map((client) => (
              <Link
                key={client.id}
                href={buildHref("/clients/$clientId", { clientId: client.id })}
                className="surface block p-3.5"
              >
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-[12px] font-semibold text-slate-600">
                    {initials(client.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">{capitalizeInitial(client.name)}</p>
                    <p className="truncate text-[11.5px] text-muted-foreground">
                      {client.client_type} · {client.city || "-"}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={client.status} />
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] text-slate-600">
                        {openCasesFor(client)} open cases
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300" />
                </div>
              </Link>
            ))}
          </div>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-[11.5px] text-muted-foreground">
        <Archive className="h-3.5 w-3.5" />
        Archived clients stay searchable with their full history but drop out of the active dashboard counts.
        <span className="mx-1 hidden h-3 w-px bg-border sm:block" />
        <Phone className="h-3.5 w-3.5" />
        WhatsApp numbers are used by the communication centre for click-to-chat drafts.
      </div>

      <ClientFormDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}
