"use client";
import { buildHref } from "@/lib/navigation";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  ArrowLeft,
  Pencil,
  Archive,
  RotateCcw,
  Plus,
  Briefcase,
  FolderOpen,
  Inbox,
  SquareCheck,
  FileWarning,
  MapPin,
  Phone,
  Mail,
  CreditCard,
  Building2,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import SectionCard from "@/components/common/SectionCard";
import EmptyState from "@/components/common/EmptyState";
import ActivityFeed from "@/features/dashboard/components/ActivityFeed";
import ClientFormDialog from "@/features/clients/components/ClientFormDialog";
import CaseFormDialog from "@/features/cases/components/CaseFormDialog";
import RequestBuilderDialog from "@/features/requests/components/RequestBuilderDialog";
import TaskFormDialog from "@/features/tasks/components/TaskFormDialog";
import NoticeFormDialog from "@/features/notices/components/NoticeFormDialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { textareaClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate, useRecord } from "@/lib/data";
import { capitalizeInitial, fmtDate, formatLinkedTitle, initials, isOverdue, pkr } from "@/lib/format";

function Row({ label, value, mono }) {
  return (
    <div className="min-w-0">
      <p className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-slate-400">{label}</p>
      <p className={`mt-0.5 truncate text-[12.5px] text-ink ${mono ? "font-mono text-[12px]" : ""}`}>
        {value || "-"}
      </p>
    </div>
  );
}

export default function ClientDetailPage() {
  const { clientId } = useParams();
  const { data: client, isLoading } = useRecord("clients", db.clients, clientId);
  const { data: cases = [] } = useCollection("cases", db.cases, {
    client_id: clientId,
  });
  const { data: documents = [] } = useCollection("documents", db.documents, {
    client_id: clientId,
  });
  const { data: requests = [] } = useCollection("requests", db.requests, {
    client_id: clientId,
  });
  const { data: tasks = [] } = useCollection("tasks", db.tasks, {
    client_id: clientId,
  });
  const { data: notices = [] } = useCollection("notices", db.notices, {
    client_id: clientId,
  });
  const { data: financials = [] } = useCollection("financials", db.financials, {
    client_id: clientId,
  });
  const { data: activity = [] } = useCollection("activity", db.activity, {
    client_id: clientId,
  });
  const invalidate = useInvalidate();

  const [editOpen, setEditOpen] = useState(false);
  const [caseOpen, setCaseOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    if (client) setNotes(client.notes || "");
  }, [client?.id, client?.notes]);

  const stats = useMemo(() => {
    const openCases = cases.filter((item) => item.status !== "Completed");
    const pendingDocs = (requests || []).reduce(
      (sum, request) => sum + (request.items || []).filter((item) => item.status === "Requested").length,
      0,
    );
    return {
      openCases: openCases.length,
      pendingDocs,
      openTasks: tasks.filter((task) => task.status !== "Completed").length,
      openNotices: notices.filter((notice) => notice.status !== "Closed").length,
      overdue: openCases.filter((item) => isOverdue(item.due_date, item.status)).length,
    };
  }, [cases, requests, tasks, notices]);

  const toggleArchive = async () => {
    const nextStatus = client.status === "Archived" ? "Active" : "Archived";
    await db.clients.update(client.id, { status: nextStatus });
    await logActivity({
      action: nextStatus === "Archived" ? "Client archived" : "Client restored",
      detail: client.name,
      entity_type: "client",
      entity_id: client.id,
      client_id: client.id,
      client_name: client.name,
    });
    invalidate(["clients", "activity"]);
    toast.success(nextStatus === "Archived" ? "Client archived" : "Client restored");
  };

  const saveNotes = async () => {
    setSavingNotes(true);
    await db.clients.update(client.id, { notes });
    await logActivity({
      action: "Internal note updated",
      detail: client.name,
      entity_type: "client",
      entity_id: client.id,
      client_id: client.id,
      client_name: client.name,
    });
    invalidate(["clients", "activity"]);
    setSavingNotes(false);
    toast.success("Internal notes saved");
  };

  if (isLoading) {
    return <div className="surface h-64 animate-pulse" />;
  }

  if (!client) {
    return (
      <EmptyState
        title="Client not found"
        description="This client may have been removed or you may not have access."
      >
        <Link href="/clients">
          <Button variant="outline">Back to clients</Button>
        </Link>
      </EmptyState>
    );
  }

  const years = Array.from(new Set(financials.map((item) => item.tax_year)))
    .sort()
    .reverse();

  return (
    <div>
      <Link
        href="/clients"
        className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All clients
      </Link>

      <PageHeader
        meta={<>Client profile · {client.client_type}</>}
        title={capitalizeInitial(client.name)}
        description={`${client.profession || "-"}${client.city ? ` · ${client.city}` : ""}`}
      >
        <Button variant="outline" onClick={() => setEditOpen(true)} className="h-9 gap-1.5 text-[13px]">
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Button>
        <Button variant="outline" onClick={toggleArchive} className="h-9 gap-1.5 text-[13px]">
          {client.status === "Archived" ? (
            <RotateCcw className="h-3.5 w-3.5" />
          ) : (
            <Archive className="h-3.5 w-3.5" />
          )}
          {client.status === "Archived" ? "Restore" : "Archive"}
        </Button>
        <Button
          onClick={() => setCaseOpen(true)}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Plus className="h-4 w-4" /> New case
        </Button>
      </PageHeader>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Open cases",
            value: stats.openCases,
            icon: Briefcase,
            tone: "text-brand-strong bg-brand-soft",
          },
          {
            label: "Documents pending",
            value: stats.pendingDocs,
            icon: FolderOpen,
            tone: "text-amber-700 bg-amber-50",
          },
          {
            label: "Open tasks",
            value: stats.openTasks,
            icon: SquareCheck,
            tone: "text-indigo-600 bg-indigo-50",
          },
          {
            label: "Open notices",
            value: stats.openNotices,
            icon: FileWarning,
            tone: "text-rose-600 bg-rose-50",
          },
        ].map((item) => (
          <div key={item.label} className="surface flex items-center gap-3 p-3.5">
            <span className={`grid h-9 w-9 place-items-center rounded-xl ${item.tone}`}>
              <item.icon className="h-4 w-4" />
            </span>
            <div>
              <p className="num font-heading text-[19px] font-semibold leading-none text-ink">{item.value}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">{item.label}</p>
            </div>
          </div>
        ))}
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="mb-4 h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
          {[
            ["overview", "Overview"],
            ["cases", `Cases (${cases.length})`],
            ["documents", `Documents (${documents.length})`],
            ["requests", `Requests (${requests.length})`],
            ["tasks", `Tasks (${tasks.length})`],
            ["notices", `Notices (${notices.length})`],
            ["history", "Tax history"],
            ["notes", "Internal notes"],
          ].map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="rounded-lg border border-transparent px-3 py-1.5 text-[12.5px] font-medium text-slate-600 data-[state=active]:border-border data-[state=active]:bg-white data-[state=active]:text-ink data-[state=active]:shadow-sm"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-0 grid gap-4 lg:grid-cols-3">
          <SectionCard
            className="lg:col-span-2"
            title="Contact and identification"
            subtitle="Client information"
          >
            <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
              <Row label="Client type" value={client.client_type} />
              <Row label="Status" value={client.status} />
              <Row label="Client since" value={fmtDate(client.date_added)} />
              <Row label="NTN" value={client.ntn} mono />
              <Row label="CNIC" value={client.cnic} mono />
              <div className="col-span-2 sm:col-span-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2">
                    <Phone className="mt-0.5 h-3.5 w-3.5 text-slate-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400">Phone</p>
                      <p className="truncate text-[12px] text-ink">{client.phone || "-"}</p>
                      <p className="truncate text-[10.5px] text-muted-foreground">
                        WhatsApp {client.whatsapp || "-"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2">
                    <Mail className="mt-0.5 h-3.5 w-3.5 text-slate-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400">Email</p>
                      <p className="truncate text-[12px] text-ink">{client.email || "-"}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 text-slate-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wide text-slate-400">Address</p>
                      <p className="text-[12px] leading-snug text-ink">{client.address || "-"}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-border bg-white p-3">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                Latest note
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-slate-600">
                {client.notes || "No notes recorded for this client yet."}
              </p>
            </div>
          </SectionCard>

          <div className="space-y-4">
            <SectionCard title="Quick actions" bodyClassName="space-y-2 p-3">
              {[
                {
                  label: "Request documents",
                  icon: Inbox,
                  onClick: () => setRequestOpen(true),
                },
                {
                  label: "Add a task",
                  icon: SquareCheck,
                  onClick: () => setTaskOpen(true),
                },
                {
                  label: "Record a notice",
                  icon: FileWarning,
                  onClick: () => setNoticeOpen(true),
                },
              ].map((action) => (
                <button
                  key={action.label}
                  onClick={action.onClick}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-left text-[12.5px] font-medium text-ink transition-colors hover:border-brand/40 hover:bg-brand-soft/50"
                >
                  <action.icon className="h-4 w-4 text-slate-400" />
                  {action.label}
                </button>
              ))}
            </SectionCard>

            <SectionCard title="Activity history" subtitle="Latest changes on this client">
              <ActivityFeed items={activity} limit={5} />
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="cases" className="mt-0">
          <SectionCard
            title="Tax cases"
            subtitle="Every service matter opened for this client"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCaseOpen(true)}
                className="h-8 gap-1 text-[12px]"
              >
                <Plus className="h-3.5 w-3.5" /> New case
              </Button>
            }
            bodyClassName="p-0"
          >
            {cases.length ? (
              <ul className="divide-y divide-border">
                {cases.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={buildHref("/cases/$caseId", { caseId: item.id })}
                      className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-ink">{formatLinkedTitle(item.title, client.name)}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {item.case_id} · {item.service_type} · TY {item.tax_year}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="num text-[11.5px] text-muted-foreground">
                          Due {fmtDate(item.due_date)}
                        </span>
                        <StatusBadge
                          status={isOverdue(item.due_date, item.status) ? "Overdue" : item.status}
                        />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={Briefcase}
                title="No cases yet"
                description="Create the first case for this client."
              />
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="documents" className="mt-0">
          <SectionCard
            title="Documents"
            subtitle="Received, reviewed and requested files"
            bodyClassName="p-0"
          >
            {documents.length ? (
              <ul className="divide-y divide-border">
                {documents.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                      <FolderOpen className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-ink">{doc.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {doc.doc_type} · {capitalizeInitial(doc.uploaded_by || "Client")} · {fmtDate(doc.created_date)}
                      </p>
                    </div>
                    <StatusBadge status={doc.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={FolderOpen}
                title="No documents"
                description="Documents appear here once requested or uploaded."
              />
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="requests" className="mt-0">
          <SectionCard
            title="Document requests"
            subtitle="Client-facing collection links"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRequestOpen(true)}
                className="h-8 gap-1 text-[12px]"
              >
                <Plus className="h-3.5 w-3.5" /> New request
              </Button>
            }
            bodyClassName="p-0"
          >
            {requests.length ? (
              <ul className="divide-y divide-border">
                {requests.map((request) => {
                  const items = request.items || [];
                  const received = items.filter((item) => item.status === "Received").length;
                  return (
                    <li key={request.id}>
                      <Link
                        href={buildHref("/requests/$requestId", {
                          requestId: request.id,
                        })}
                        className="block px-4 py-3 transition-colors hover:bg-slate-50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-[12.5px] font-medium text-ink">{formatLinkedTitle(request.title, request.client_name)}</p>
                          <StatusBadge status={request.status} />
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-brand"
                              style={{
                                width: `${items.length ? (received / items.length) * 100 : 0}%`,
                              }}
                            />
                          </div>
                          <span className="num text-[10.5px] text-muted-foreground">
                            {received}/{items.length} received
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                icon={Inbox}
                title="No requests"
                description="Request documents without making the client register."
              />
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="tasks" className="mt-0">
          <SectionCard
            title="Tasks"
            subtitle="Internal work assigned for this client"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => setTaskOpen(true)}
                className="h-8 gap-1 text-[12px]"
              >
                <Plus className="h-3.5 w-3.5" /> Add task
              </Button>
            }
            bodyClassName="p-0"
          >
            {tasks.length ? (
              <ul className="divide-y divide-border">
                {tasks.map((task) => (
                  <li key={task.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-ink">{task.title}</p>
                      <p className="text-[11px] text-muted-foreground">Due {fmtDate(task.due_date)}</p>
                    </div>
                    <StatusBadge status={isOverdue(task.due_date, task.status) ? "Overdue" : task.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={SquareCheck}
                title="No tasks"
                description="Add a task to track work for this client."
              />
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="notices" className="mt-0">
          <SectionCard
            title="FBR notices"
            subtitle="Notices recorded for this client"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => setNoticeOpen(true)}
                className="h-8 gap-1 text-[12px]"
              >
                <Plus className="h-3.5 w-3.5" /> Record notice
              </Button>
            }
            bodyClassName="p-0"
          >
            {notices.length ? (
              <ul className="divide-y divide-border">
                {notices.map((notice) => (
                  <li key={notice.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-ink">{notice.notice_type}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {notice.reference || "No reference"} · TY {notice.tax_year} · reply by{" "}
                        {fmtDate(notice.response_deadline)}
                      </p>
                    </div>
                    <StatusBadge status={notice.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={FileWarning}
                title="No notices"
                description="Record any department correspondence here."
              />
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="history" className="mt-0">
          <SectionCard
            title="Tax history"
            subtitle="Confirmed figures carried forward from earlier years"
            action={
              <Link
                href="/tax-history"
                className="text-[11.5px] font-medium text-brand-strong hover:underline"
              >
                Compare years
              </Link>
            }
          >
            {years.length ? (
              <div className="space-y-4">
                {years.map((year) => (
                  <div key={year}>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                      Tax year {year}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {financials
                        .filter((record) => record.tax_year === year)
                        .map((record) => (
                          <div key={record.id} className="rounded-lg border border-border px-3 py-2">
                            <p className="text-[10.5px] uppercase tracking-wide text-slate-400">
                              {record.category}
                            </p>
                            <p className="truncate text-[12px] font-medium text-ink">{record.label}</p>
                            <p className="num text-[12px] text-slate-600">{pkr(record.amount)}</p>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Building2}
                title="No historical figures"
                description="Approved values are stored per tax year."
              />
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="notes" className="mt-0">
          <SectionCard title="Internal notes" subtitle="Only visible to the practice team">
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={`${textareaClass} min-h-[160px]`}
              placeholder="Working notes, client preferences, follow-up context…"
            />

            <div className="mt-3 flex justify-end">
              <Button
                onClick={saveNotes}
                disabled={savingNotes}
                className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
              >
                <Save className="h-3.5 w-3.5" /> {savingNotes ? "Saving…" : "Save notes"}
              </Button>
            </div>
          </SectionCard>
        </TabsContent>
      </Tabs>

      <ClientFormDialog open={editOpen} onOpenChange={setEditOpen} client={client} />
      <CaseFormDialog open={caseOpen} onOpenChange={setCaseOpen} fixedClientId={client.id} />
      <RequestBuilderDialog open={requestOpen} onOpenChange={setRequestOpen} clientId={client.id} />
      <TaskFormDialog open={taskOpen} onOpenChange={setTaskOpen} fixedClientId={client.id} />
      <NoticeFormDialog open={noticeOpen} onOpenChange={setNoticeOpen} fixedClientId={client.id} />
    </div>
  );
}
