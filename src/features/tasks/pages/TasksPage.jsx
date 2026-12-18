"use client";
import { useMemo, useState } from "react";

import { Plus, Search, LayoutGrid, List, SquareCheck } from "lucide-react";
import PageHeader from "@/components/common/PageHeader";
import StatCard from "@/components/common/StatCard";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import TaskCard from "@/features/tasks/components/TaskCard";
import TaskFormDialog from "@/features/tasks/components/TaskFormDialog";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/common/FormField";
import { db, useCollection } from "@/lib/data";
import { PRIORITIES } from "@/lib/constants/priorities";
import { TASK_STATUSES } from "@/features/tasks/config/statuses";
import { capitalizeInitial, fmtDate, formatLinkedTitle, isOverdue } from "@/lib/format";

const STATUS_DOT = {
  "To Do": "bg-slate-400",
  "In Progress": "bg-sky-500",
  Review: "bg-amber-500",
  Completed: "bg-emerald-500",
};

export default function TasksPage() {
  const { data: tasks = [] } = useCollection("tasks", db.tasks);
  const [view, setView] = useState("board");
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("All");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesTerm =
        !term ||
        [task.title, task.client_name, task.case_title]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(term));
      return matchesTerm && (priority === "All" || task.priority === priority);
    });
  }, [tasks, search, priority]);

  const stats = useMemo(() => {
    const open = tasks.filter((task) => task.status !== "Completed");
    return {
      open: open.length,
      progress: tasks.filter((task) => task.status === "In Progress").length,
      review: tasks.filter((task) => task.status === "Review").length,
      overdue: open.filter((task) => isOverdue(task.due_date, task.status)).length,
      completion: tasks.length
        ? Math.round((tasks.filter((task) => task.status === "Completed").length / tasks.length) * 100)
        : 0,
    };
  }, [tasks]);

  const openTask = (task) => {
    setEditing(task);
    setDialogOpen(true);
  };

  return (
    <div>
      <PageHeader
        meta="Work management"
        title="Tasks"
        description="Track deadlines and progress across your client work."
      >
        <div
          className="flex rounded-lg border border-border bg-white p-0.5"
          role="group"
          aria-label="Task view"
        >
          <button
            type="button"
            onClick={() => setView("board")}
            aria-pressed={view === "board"}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium ${
              view === "board" ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Board
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            aria-pressed={view === "list"}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium ${
              view === "list" ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <List className="h-3.5 w-3.5" /> List
          </button>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Plus className="h-4 w-4" /> Add task
        </Button>
      </PageHeader>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={SquareCheck}
          label="Open tasks"
          value={stats.open}
          hint={`${stats.completion}% of all tasks completed`}
        />
        <StatCard
          icon={SquareCheck}
          label="In progress"
          value={stats.progress}
          hint="Being worked on now"
          tone="indigo"
        />
        <StatCard
          icon={SquareCheck}
          label="Awaiting review"
          value={stats.review}
          hint="Ready for your review"
          tone="amber"
        />
        <StatCard
          icon={SquareCheck}
          label="Overdue"
          value={stats.overdue}
          hint="Past the internal due date"
          tone="rose"
        />
      </div>

      <div className="surface mb-4 p-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tasks, clients or cases…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <select
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
            className={`${inputClass} lg:w-[140px]`}
          >
            <option value="All">All priorities</option>
            {PRIORITIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
      </div>

      {view === "board" ? (
        <div className="mx-[-0.25rem] flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-3 sm:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:pb-0">
          {TASK_STATUSES.map((status) => {
            const columnTasks = filtered.filter((task) => task.status === status);
            return (
              <div
                key={status}
                className="w-[82vw] min-w-[260px] max-w-[360px] snap-start rounded-2xl border border-border bg-slate-50/70 p-2.5 lg:min-w-0 lg:w-auto lg:max-w-none"
              >
                <div className="mb-3 flex items-center justify-between rounded-xl bg-white/80 px-2.5 py-2 ring-1 ring-border/70">
                  <p className="flex items-center gap-2 text-[11.5px] font-semibold text-slate-700">
                    <span className={"h-2 w-2 rounded-full " + (STATUS_DOT[status] || "bg-slate-400")} />
                    {status}
                  </p>
                  <span className="num grid h-6 min-w-6 place-items-center rounded-full bg-slate-100 px-1.5 text-[10.5px] font-semibold text-slate-600">
                    {columnTasks.length}
                  </span>
                </div>
                <div className="min-h-36 space-y-2">
                  {columnTasks.map((task) => (
                    <TaskCard key={task.id} task={task} onClick={() => openTask(task)} />
                  ))}
                  {!columnTasks.length && (
                    <p className="rounded-lg border border-dashed border-border px-2 py-6 text-center text-[11px] text-slate-400">
                      Nothing here
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto lg:block">
            <div className="surface min-w-[760px] overflow-hidden">
              {filtered.length ? (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-slate-50/60 text-left">
                      {["Task", "Client / case", "Priority", "Due", "Status", ""].map((heading) => (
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
                    {filtered.map((task) => (
                      <tr key={task.id} className="gradient-hover border-b border-border/60 last:border-0">
                        <td className="px-4 py-3">
                          <p className="text-[12.5px] font-medium text-ink">{task.title}</p>
                          {task.description && (
                            <p className="truncate text-[11px] text-muted-foreground">{task.description}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[11.5px] text-slate-600">
                          {task.client_name ? capitalizeInitial(task.client_name) : "-"}
                          {task.case_title ? (
                            <span className="block text-[10.5px] text-muted-foreground">
                              {formatLinkedTitle(task.case_title, task.client_name)}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={task.priority} dot={false} />
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-[11.5px] ${isOverdue(task.due_date, task.status) ? "font-medium text-rose-600" : "text-slate-600"}`}
                          >
                            {fmtDate(task.due_date)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            status={isOverdue(task.due_date, task.status) ? "Overdue" : task.status}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => openTask(task)}
                            className="text-[11.5px] font-medium text-brand-strong hover:underline"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <EmptyState
                  icon={SquareCheck}
                  title="No tasks match"
                  description="Adjust the filters or add a task."
                />
              )}
            </div>
          </div>
          ) : (
          <div className="space-y-2 lg:hidden">
            {filtered.length ? (
              filtered.map((task) => {
                const overdue = isOverdue(task.due_date, task.status);
                return (
                  <article
                    key={task.id}
                    className="gradient-hover rounded-2xl border border-border bg-white p-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => openTask(task)}
                        className="min-w-0 flex-1 text-left focus-brand"
                      >
                        <span className="block text-[13px] font-semibold leading-snug text-ink">
                          {task.title}
                        </span>
                        {task.description && (
                          <span className="mt-1 block line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                            {task.description}
                          </span>
                        )}
                      </button>
                      <StatusBadge status={task.priority} dot={false} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[10.5px] text-muted-foreground">
                      <span className="max-w-full truncate rounded-full bg-slate-50 px-2.5 py-1">
                        {task.client_name ? capitalizeInitial(task.client_name) : formatLinkedTitle(task.case_title) || "No client linked"}
                      </span>
                      <span className={overdue ? "font-semibold text-rose-600" : ""}>
                        Due {fmtDate(task.due_date)}
                      </span>
                      <StatusBadge status={overdue ? "Overdue" : task.status} />
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="surface p-4">
                <EmptyState
                  icon={SquareCheck}
                  title="No tasks match"
                  description="Adjust the filters or add a task."
                />
              </div>
            )}
          </div>
        </>
      )}

      <TaskFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        task={editing}
      />
    </div>
  );
}
