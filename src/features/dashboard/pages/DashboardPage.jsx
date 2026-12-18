"use client";
import { buildHref } from "@/lib/navigation";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";

import {
  Users,
  Briefcase,
  CircleCheck,
  FolderOpen,
  Clock,
  CalendarClock,
  SquareCheck,
  Eye,
  Plus,
  Inbox,
  FileWarning,
  ChartColumn,
  CircleAlert,
  ArrowRight,
} from "lucide-react";

import PageHeader from "@/components/common/PageHeader";
import PracticeIllustration from "@/components/common/PracticeIllustration";
import StatCard from "@/components/common/StatCard";
import SectionCard from "@/components/common/SectionCard";
import EmptyState from "@/components/common/EmptyState";
import CasesByStatus from "@/features/dashboard/components/CasesByStatus";
import ActivityFeed from "@/features/dashboard/components/ActivityFeed";
import ClientFormDialog from "@/features/clients/components/ClientFormDialog";
import CaseFormDialog from "@/features/cases/components/CaseFormDialog";
import TaskFormDialog from "@/features/tasks/components/TaskFormDialog";
import RequestBuilderDialog from "@/features/requests/components/RequestBuilderDialog";
import NoticeFormDialog from "@/features/notices/components/NoticeFormDialog";
import { Button } from "@/components/ui/button";
import { db, useCollection } from "@/lib/data";
import { buildCalendarEntries } from "@/features/calendar/lib/calendar-events";
import { capitalizeInitial, daysUntil, fmtDay, formatLinkedTitle, isOverdue } from "@/lib/format";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";

const STATUS_COLOR = {
  "Information Requested": "bg-amber-500",
  "Waiting for Client": "bg-amber-400",
  "In Progress": "bg-brand",
  "Under Review": "bg-violet-500",
  "Documents Received": "bg-indigo-500",
  Open: "bg-sky-500",
};

export default function DashboardPage() {
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const { data: tasks = [] } = useCollection("tasks", db.tasks);
  const { data: documents = [] } = useCollection("documents", db.documents);
  const { data: requests = [] } = useCollection("requests", db.requests);
  const { data: deadlines = [] } = useCollection("deadlines", db.deadlines);
  const { data: activity = [] } = useCollection("activity", db.activity);
  const navigate = useRouter();
  const { lawyerFirstName, practiceName } = usePracticeProfile();
  const calendarEntries = useMemo(() => buildCalendarEntries({ deadlines, cases }), [deadlines, cases]);

  const [clientOpen, setClientOpen] = useState(false);
  const [caseOpen, setCaseOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);

  const stats = useMemo(() => {
    // Current clients = active + onboarding. Archived profiles are reported separately.
    const currentClients = clients.filter((client) => ["Active", "Onboarding"].includes(client.status));
    const archivedClients = clients.filter((client) => client.status === "Archived");
    const activeCases = cases.filter((item) => item.status !== "Completed");
    const completedCases = cases.filter((item) => item.status === "Completed");

    // One unresolved requirement per request item. A loose document record only
    // counts when the same requirement is not already counted through its request.
    const liveRequests = requests.filter((request) => !["Closed", "Draft"].includes(request.status));
    const countedRequirements = new Set();
    let outstandingRequirements = 0;
    liveRequests.forEach((request) => {
      (request.items || []).forEach((item) => {
        if (!["Requested", "Replacement Required"].includes(item.status)) return;
        outstandingRequirements += 1;
        countedRequirements.add(`${request.id}|${item.doc_type || item.label}`);
      });
    });
    documents.forEach((doc) => {
      if (!["Requested", "Replacement Required"].includes(doc.status)) return;
      if (countedRequirements.has(`${doc.request_id || ""}|${doc.doc_type || ""}`)) return;
      outstandingRequirements += 1;
    });

    const awaitingReview = documents.filter((doc) => ["Received", "Under Review"].includes(doc.status));
    const overdueCases = cases.filter((item) => isOverdue(item.due_date, item.status));
    const upcoming = calendarEntries.filter((item) => {
      const diff = daysUntil(item.date);
      return item.caseStatus !== "Completed" && diff !== null && diff >= 0 && diff <= 14;
    });
    const inProgressTasks = tasks.filter((task) => task.status === "In Progress");

    return {
      currentClients: currentClients.length,
      archivedClients: archivedClients.length,
      activeCases: activeCases.length,
      completedCases: completedCases.length,
      outstandingRequirements,
      awaitingReview: awaitingReview.length,
      overdueCases: overdueCases.length,
      upcoming: upcoming.length,
      inProgressTasks: inProgressTasks.length,
    };
  }, [clients, cases, documents, requests, deadlines, calendarEntries, tasks]);

  const upcomingList = useMemo(
    () =>
      calendarEntries
        .filter(
          (item) =>
            item.caseStatus !== "Completed" && daysUntil(item.date) !== null && daysUntil(item.date) >= 0,
        )
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 5),
    [calendarEntries],
  );

  const pendingRequests = useMemo(
    () =>
      requests
        .filter((request) => ["Sent", "Partially Submitted"].includes(request.status))
        .map((request) => {
          const items = request.items || [];
          const received = items.filter((item) => item.status === "Received").length;
          return {
            ...request,
            total: items.length,
            received,
            missing: items.length - received,
            percent: items.length ? Math.round((received / items.length) * 100) : 0,
          };
        })
        .sort((a, b) => b.missing - a.missing)
        .slice(0, 4),
    [requests],
  );

  const today = useMemo(
    () =>
      new Date().toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    [],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        meta={practiceName}
        title={`Good afternoon, ${lawyerFirstName}`}
        description={`${today} · Your solo practice overview.`}
        artwork={<PracticeIllustration />}
      >
        <Button variant="outline" onClick={() => setCaseOpen(true)} className="h-9 gap-1.5 text-[13px]">
          <Briefcase className="h-4 w-4" /> Create case
        </Button>
        <Button
          onClick={() => setClientOpen(true)}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Plus className="h-4 w-4" /> Add client
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          icon={Users}
          label="Current clients"
          value={stats.currentClients}
          hint={`Active + onboarding${stats.archivedClients ? ` · ${stats.archivedClients} archived` : ""}`}
        />

        <StatCard
          icon={Briefcase}
          label="Active cases"
          value={stats.activeCases}
          hint="Not yet marked completed"
          tone="indigo"
        />
        <StatCard
          icon={CircleCheck}
          label="Completed cases"
          value={stats.completedCases}
          hint="Marked completed"
          tone="emerald"
        />
        <StatCard
          icon={FolderOpen}
          label="Outstanding requirements"
          value={stats.outstandingRequirements}
          hint="Unresolved items on open requests"
          tone="amber"
        />

        <StatCard
          icon={CircleAlert}
          label="Overdue cases"
          value={stats.overdueCases}
          hint="Past the internal due date"
          tone="rose"
        />
        <StatCard
          icon={CalendarClock}
          label="Upcoming deadlines"
          value={stats.upcoming}
          hint="Next 14 days"
          tone="indigo"
        />
        <StatCard
          icon={SquareCheck}
          label="Tasks in progress"
          value={stats.inProgressTasks}
          hint="Across your workspace"
        />
        <StatCard
          icon={Eye}
          label="Awaiting document review"
          value={stats.awaitingReview}
          hint="Received, not yet accepted"
          tone="amber"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Cases by status" subtitle="Live case distribution">
          <CasesByStatus cases={cases} />
        </SectionCard>

        <SectionCard
          title="Upcoming deadlines"
          subtitle="Next items on the compliance calendar"
          action={
            <Link href="/calendar" className="text-[11.5px] font-medium text-brand-strong hover:underline">
              Calendar
            </Link>
          }
        >
          <ul className="space-y-2.5">
            {upcomingList.map((deadline) => {
              const diff = daysUntil(deadline.date);
              return (
                <li key={deadline.id} className="flex items-start gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-50 ring-1 ring-border">
                    <span className="text-[10px] font-semibold uppercase text-slate-500">
                      {fmtDay(deadline.date).split(" ")[1]}
                    </span>
                    <span className="num -mt-1 text-[13px] font-semibold text-ink">
                      {fmtDay(deadline.date).split(" ")[0]}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-ink">{formatLinkedTitle(deadline.title, deadline.client_name)}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {deadline.source === "case" ? "Tax case due: " : ""}
                      {deadline.client_name ? capitalizeInitial(deadline.client_name) : "Practice-wide"} ·{" "}
                      {deadline.source === "case" ? "Case due date" : deadline.category}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-medium ${
                      diff <= 2 ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {diff === 0 ? "Today" : `${diff}d`}
                  </span>
                </li>
              );
            })}
            {!upcomingList.length && (
              <EmptyState
                icon={CalendarClock}
                title="No upcoming deadlines"
                description="Case due dates and added deadlines appear here."
              />
            )}
          </ul>
        </SectionCard>

        <SectionCard
          title="Pending client documents"
          subtitle="Requests still waiting on the client"
          action={
            <Link href="/requests" className="text-[11.5px] font-medium text-brand-strong hover:underline">
              All requests
            </Link>
          }
        >
          <ul className="space-y-3">
            {pendingRequests.map((request) => (
              <li key={request.id}>
                <Link
                  href={buildHref("/requests/$requestId", {
                    requestId: request.id,
                  })}
                  className="group block"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[12.5px] font-medium text-ink group-hover:text-brand-strong">
                      {capitalizeInitial(request.client_name)}
                    </p>
                    <span className="num shrink-0 text-[11px] text-muted-foreground">
                      {request.received}/{request.total}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {formatLinkedTitle(request.case_title || request.title, request.client_name)}
                  </p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${request.percent}%` }}
                    />
                  </div>
                </Link>
              </li>
            ))}
            {!pendingRequests.length && (
              <EmptyState
                icon={Inbox}
                title="Nothing outstanding"
                description="Every request has been submitted."
              />
            )}
          </ul>
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-3"
          title="Recent activity"
          subtitle="Documents, cases, tasks and client updates"
          action={
            <Link href="/cases" className="text-[11.5px] font-medium text-brand-strong hover:underline">
              View cases
            </Link>
          }
        >
          <ActivityFeed items={activity} limit={7} />
        </SectionCard>
      </div>

      <SectionCard title="Quick actions" subtitle="The six tasks lawyers repeat every day">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: "Add client",
              icon: Users,
              onClick: () => setClientOpen(true),
            },
            {
              label: "Create tax case",
              icon: Briefcase,
              onClick: () => setCaseOpen(true),
            },
            {
              label: "Request documents",
              icon: Inbox,
              onClick: () => setRequestOpen(true),
            },
            {
              label: "Add task",
              icon: SquareCheck,
              onClick: () => setTaskOpen(true),
            },
            {
              label: "Add notice",
              icon: FileWarning,
              onClick: () => setNoticeOpen(true),
            },
            {
              label: "Generate report",
              icon: ChartColumn,
              onClick: () => navigate.push(buildHref("/reports", {})),
            },
          ].map((action) => (
            <button
              key={action.label}
              onClick={action.onClick}
              className="gradient-hover group flex flex-col items-start gap-2 rounded-xl border border-border bg-white p-3 text-left hover:-translate-y-0.5"
            >
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand-strong">
                <action.icon className="h-4 w-4" />
              </span>
              <span className="text-[12px] font-medium text-ink">{action.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[11.5px] text-slate-600">
          <span className="font-medium text-ink">Suggested next step</span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          Open a client or case to continue working on a matter.
          <Link
            href="/clients"
            className="ml-auto inline-flex items-center gap-1 font-medium text-brand-strong hover:underline"
          >
            Go to clients <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </SectionCard>

      <ClientFormDialog open={clientOpen} onOpenChange={setClientOpen} />
      <CaseFormDialog open={caseOpen} onOpenChange={setCaseOpen} />
      <TaskFormDialog open={taskOpen} onOpenChange={setTaskOpen} />
      <RequestBuilderDialog open={requestOpen} onOpenChange={setRequestOpen} />
      <NoticeFormDialog open={noticeOpen} onOpenChange={setNoticeOpen} />
    </div>
  );
}
