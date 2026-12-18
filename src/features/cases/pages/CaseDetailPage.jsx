"use client";
import { buildHref } from "@/lib/navigation";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  ArrowLeft,
  Pencil,
  Inbox,
  SquareCheck,
  FileText,
  CircleCheck,
  FolderOpen,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import SectionCard from "@/components/common/SectionCard";
import EmptyState from "@/components/common/EmptyState";
import ActivityFeed from "@/features/dashboard/components/ActivityFeed";
import RequirementsEditor from "@/features/cases/components/RequirementsEditor";
import CaseSummaryDialog from "@/features/cases/components/CaseSummaryDialog";
import CaseFormDialog from "@/features/cases/components/CaseFormDialog";
import RequestBuilderDialog from "@/features/requests/components/RequestBuilderDialog";
import TaskFormDialog from "@/features/tasks/components/TaskFormDialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { inputClass, textareaClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate, useRecord } from "@/lib/data";
import { CASE_STATUSES } from "@/features/cases/config/statuses";
import { capitalizeInitial, daysUntil, estimateProgress, fmtDate, formatLinkedTitle, isOverdue } from "@/lib/format";

export default function CaseDetailPage() {
  const { caseId } = useParams();
  const { data: caseRecord, isLoading } = useRecord("cases", db.cases, caseId);
  const clientId = caseRecord?.client_id;
  const { data: client } = useRecord("clients", db.clients, clientId);
  const { data: documents = [] } = useCollection("documents", db.documents, {
    case_id: caseId,
  });
  const { data: requests = [] } = useCollection("requests", db.requests, {
    case_id: caseId,
  });
  const { data: tasks = [] } = useCollection("tasks", db.tasks, {
    case_id: caseId,
  });
  const { data: activity = [] } = useCollection("activity", db.activity, {
    case_id: caseRecord?.case_id || "none",
  });
  const invalidate = useInvalidate();

  const [editOpen, setEditOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (caseRecord) {
      setNotes(caseRecord.notes || "");
      setStatus(caseRecord.status);
    }
  }, [caseRecord?.id, caseRecord?.notes, caseRecord?.status]);

  const persistStatus = async (value) => {
    setStatus(value);
    await db.cases.update(caseRecord.id, {
      status: value,
      progress: value === "Completed" ? 100 : estimateProgress(caseRecord),
    });
    await logActivity({
      action: "Case status changed",
      detail: `${caseRecord.case_id} → ${value}`,
      entity_type: "case",
      entity_id: caseRecord.id,
      client_id: caseRecord.client_id,
      client_name: caseRecord.client_name,
      case_id: caseRecord.id,
    });
    invalidate(["cases", "activity", "clients"]);
    toast.success(`Case marked ${value}`);
  };

  const saveNotes = async () => {
    setSavingNotes(true);
    await db.cases.update(caseRecord.id, { notes });
    invalidate(["cases"]);
    setSavingNotes(false);
    toast.success("Case notes saved");
  };

  const updateTaskStatus = async (task, value) => {
    await db.tasks.update(task.id, {
      status: value,
      completed_date: value === "Completed" ? new Date().toISOString().slice(0, 10) : "",
    });
    await logActivity({
      action: value === "Completed" ? "Task completed" : "Task status changed",
      detail: `${task.title} → ${value}`,
      entity_type: "task",
      entity_id: task.id,
      client_id: task.client_id,
      client_name: task.client_name,
      case_id: caseRecord.id,
    });
    invalidate(["tasks", "activity"]);
    toast.success("Task updated");
  };

  if (isLoading) return <div className="surface h-64 animate-pulse" />;

  if (!caseRecord) {
    return (
      <EmptyState
        title="Case not found"
        description="This case may have been removed or you may not have access."
      >
        <Link href="/cases">
          <Button variant="outline">Back to cases</Button>
        </Link>
      </EmptyState>
    );
  }

  const progress = estimateProgress(caseRecord);
  const checklist = caseRecord.checklist || [];
  const received = checklist.filter((item) => item.status === "Received").length;
  const missing = checklist.filter((item) => item.status !== "Received").length;
  const diff = daysUntil(caseRecord.due_date);

  return (
    <div>
      <Link
        href="/cases"
        className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All cases
      </Link>

      <PageHeader
        meta={<>Case {caseRecord.case_id}</>}
        title={formatLinkedTitle(caseRecord.title, caseRecord.client_name)}
        description={
          <>
            <Link
              href={buildHref("/clients/$clientId", {
                clientId: caseRecord.client_id,
              })}
              className="font-medium text-brand-strong hover:underline"
            >
                {capitalizeInitial(caseRecord.client_name)}
            </Link>
            {" · "}
            {caseRecord.service_type} · Tax year {caseRecord.tax_year}
          </>
        }
      >
        <select
          value={status}
          onChange={(event) => persistStatus(event.target.value)}
          className={`${inputClass} h-10 w-full text-[12.5px] sm:w-[175px]`}
        >
          {CASE_STATUSES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <Button variant="outline" onClick={() => setEditOpen(true)} className="h-9 gap-1.5 text-[13px]">
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Button>
        <Button variant="outline" onClick={() => setSummaryOpen(true)} className="h-9 gap-1.5 text-[13px]">
          <FileText className="h-3.5 w-3.5" /> Summary
        </Button>
        {caseRecord.status !== "Completed" && (
          <Button
            onClick={() => persistStatus("Completed")}
            className="h-9 gap-1.5 bg-emerald-600 text-[13px] text-white hover:bg-emerald-700"
          >
            <CircleCheck className="h-4 w-4" /> Complete case
          </Button>
        )}
      </PageHeader>

      <div className="surface mb-4 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={isOverdue(caseRecord.due_date, caseRecord.status) ? "Overdue" : caseRecord.status}
            />
            <span className="rounded-full bg-slate-100 px-2.5 py-[3px] text-[11px] font-medium text-slate-600">
              {caseRecord.priority} priority
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-[3px] text-[11px] font-medium text-slate-600">
              {received}/{checklist.length} requirements received
            </span>
            <span
              className={`rounded-full px-2.5 py-[3px] text-[11px] font-medium ${
                diff !== null && diff < 0 ? "bg-rose-50 text-rose-600" : "bg-brand-soft text-brand-strong"
              }`}
            >
              <CalendarClock className="mr-1 inline h-3 w-3" />
              {diff === null
                ? "No due date"
                : diff < 0
                  ? `${Math.abs(diff)} days overdue`
                  : `Due in ${diff} days`}
            </span>
          </div>
          <div className="flex items-center gap-3 sm:w-[260px]">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${progress === 100 ? "bg-emerald-500" : "bg-brand"}`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="num text-[12px] font-medium text-ink">{progress}%</span>
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="mb-4 h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
          {[
            ["overview", "Overview"],
            ["requirements", `Requirements (${checklist.length})`],
            ["documents", `Documents (${documents.length})`],
            ["requests", `Requests (${requests.length})`],
            ["tasks", `Tasks (${tasks.length})`],
            ["activity", "Activity"],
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
          <div className="space-y-4 lg:col-span-2">
            <SectionCard title="Scope and description">
              <p className="text-[13px] leading-relaxed text-slate-600">
                {caseRecord.description || "No description recorded for this case yet."}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4">
                {[
                  ["Case ID", caseRecord.case_id],
                  ["Tax year", caseRecord.tax_year],
                  ["Start date", fmtDate(caseRecord.start_date)],
                  ["Due date", fmtDate(caseRecord.due_date)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-[10px] uppercase tracking-[0.1em] text-slate-400">{label}</p>
                    <p className="mt-0.5 text-[12px] font-medium text-ink">{value}</p>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              title="Case notes"
              subtitle="Internal working notes saved to this case"
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={saveNotes}
                  disabled={savingNotes}
                  className="h-8 text-[12px]"
                >
                  {savingNotes ? "Saving…" : "Save"}
                </Button>
              }
            >
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className={`${textareaClass} min-h-[120px]`}
                placeholder="Notes for the team, such as questions asked, documents chased, and review comments"
              />
            </SectionCard>
          </div>

          <div className="space-y-4">
            <SectionCard title="Progress checklist" subtitle={`${missing} items outstanding`}>
              <ul className="space-y-2">
                {checklist.slice(0, 6).map((item) => (
                  <li key={item.label} className="flex items-start gap-2 text-[12px]">
                    <span
                      className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold ${
                        item.status === "Received"
                          ? "bg-emerald-100 text-emerald-700"
                          : item.status === "Requested"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {item.status === "Received" ? "✓" : item.status === "Requested" ? "…" : ""}
                    </span>
                    <span
                      className={
                        item.status === "Received" ? "text-slate-400 line-through" : "text-slate-600"
                      }
                    >
                      {item.label}
                    </span>
                  </li>
                ))}
                {!checklist.length && (
                  <p className="text-[12px] text-muted-foreground">No checklist loaded yet.</p>
                )}
              </ul>
            </SectionCard>

            <SectionCard title="Quick actions" bodyClassName="space-y-2 p-3">
              <Button
                onClick={() => setRequestOpen(true)}
                variant="outline"
                className="h-9 w-full justify-start gap-2 text-[12.5px]"
              >
                <Inbox className="h-4 w-4 text-slate-400" /> Request documents
              </Button>
              <Button
                onClick={() => setTaskOpen(true)}
                variant="outline"
                className="h-9 w-full justify-start gap-2 text-[12.5px]"
              >
                <SquareCheck className="h-4 w-4 text-slate-400" /> Add a task
              </Button>
              <Button
                onClick={() => setSummaryOpen(true)}
                variant="outline"
                className="h-9 w-full justify-start gap-2 text-[12.5px]"
              >
                <FileText className="h-4 w-4 text-slate-400" /> Generate case summary
              </Button>
            </SectionCard>

            <SectionCard title="Client" subtitle={client?.city || "-"}>
              <Link
                href={buildHref("/clients/$clientId", {
                  clientId: caseRecord.client_id,
                })}
                className="group block"
              >
                <p className="text-[13px] font-medium text-ink group-hover:text-brand-strong">
                  {capitalizeInitial(caseRecord.client_name)}
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  NTN {client?.ntn || "-"} · {client?.client_type || "-"}
                </p>
              </Link>
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="requirements" className="mt-0">
          <RequirementsEditor caseRecord={caseRecord} />
        </TabsContent>

        <TabsContent value="documents" className="mt-0">
          <SectionCard
            title="Documents on this case"
            subtitle="Requested, received and reviewed files"
            bodyClassName="p-0"
          >
            {documents.length ? (
              <ul className="divide-y divide-border">
                {documents.map((doc) => (
                  <li key={doc.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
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
                title="No documents yet"
                description="Create a document request, then upload files from the client preview."
              />
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="requests" className="mt-0">
          <SectionCard
            title="Document requests"
            subtitle="Shareable collection links for this case"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRequestOpen(true)}
                className="h-8 gap-1 text-[12px]"
              >
                <Inbox className="h-3.5 w-3.5" /> New request
              </Button>
            }
            bodyClassName="p-0"
          >
            {requests.length ? (
              <ul className="divide-y divide-border">
                {requests.map((request) => {
                  const items = request.items || [];
                  const done = items.filter((item) => item.status === "Received").length;
                  return (
                    <li key={request.id} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={buildHref("/requests/$requestId", {
                            requestId: request.id,
                          })}
                          className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink hover:text-brand-strong"
                        >
                          {formatLinkedTitle(request.title, request.client_name)}
                        </Link>
                        <StatusBadge status={request.status} />
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{
                              width: `${items.length ? (done / items.length) * 100 : 0}%`,
                            }}
                          />
                        </div>
                        <span className="num text-[10.5px] text-muted-foreground">
                          {done}/{items.length}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                icon={Inbox}
                title="No requests yet"
                description="Select the required documents and send a request."
              />
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="tasks" className="mt-0">
          <SectionCard
            title="Tasks"
            subtitle="Internal tasks linked to this case"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => setTaskOpen(true)}
                className="h-8 gap-1 text-[12px]"
              >
                <SquareCheck className="h-3.5 w-3.5" /> Add task
              </Button>
            }
            bodyClassName="p-0"
          >
            {tasks.length ? (
              <ul className="divide-y divide-border">
                {tasks.map((task) => (
                  <li key={task.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-ink">{task.title}</p>
                      <p className="text-[11px] text-muted-foreground">Due {fmtDate(task.due_date)}</p>
                    </div>
                    <select
                      value={task.status}
                      onChange={(event) => updateTaskStatus(task, event.target.value)}
                      className={`${inputClass} h-7 w-[120px] text-[11.5px]`}
                    >
                      {["To Do", "In Progress", "Review", "Completed"].map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={SquareCheck}
                title="No tasks"
                description="Add a task to track work for this case."
              />
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="activity" className="mt-0">
          <SectionCard title="Case activity timeline" subtitle="Everything that has happened on this case">
            <ActivityFeed items={activity} limit={20} />
          </SectionCard>
        </TabsContent>
      </Tabs>

      <CaseFormDialog open={editOpen} onOpenChange={setEditOpen} caseRecord={caseRecord} />
      <RequestBuilderDialog
        open={requestOpen}
        onOpenChange={setRequestOpen}
        clientId={caseRecord.client_id}
        caseId={caseRecord.id}
      />

      <TaskFormDialog
        open={taskOpen}
        onOpenChange={setTaskOpen}
        fixedClientId={caseRecord.client_id}
        fixedCaseId={caseRecord.id}
      />

      <CaseSummaryDialog
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
        caseRecord={caseRecord}
        client={client}
        documents={documents}
        requests={requests}
        tasks={tasks}
      />
    </div>
  );
}
