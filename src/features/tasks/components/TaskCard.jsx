import { CalendarClock } from "lucide-react";
import { capitalizeInitial, formatLinkedTitle, isOverdue, fmtDay } from "@/lib/format";
import { cn } from "@/lib/utils";

const PRIORITY_DOT = {
  Urgent: "bg-rose-500",
  High: "bg-amber-500",
  Medium: "bg-sky-500",
  Low: "bg-slate-300",
};

export default function TaskCard({ task, onClick }) {
  const overdue = isOverdue(task.due_date, task.status);
  return (
    <button
      onClick={onClick}
      className="gradient-hover w-full min-w-0 rounded-xl border border-border bg-white p-3 text-left hover:-translate-y-0.5"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 flex-1 break-words text-[12.5px] font-medium leading-snug text-ink">
          {task.title}
        </p>
        <span
          className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", PRIORITY_DOT[task.priority] || "bg-slate-300")}
        />
      </div>
      {(task.client_name || task.case_title) && (
        <p className="mt-1 truncate text-[11px] text-muted-foreground">
          {task.client_name ? capitalizeInitial(task.client_name) : formatLinkedTitle(task.case_title)}
        </p>
      )}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span
          className={cn(
            "flex items-center gap-1 text-[10.5px]",
            overdue ? "font-medium text-rose-600" : "text-slate-500",
          )}
        >
          <CalendarClock className="h-3 w-3" />
          {fmtDay(task.due_date)}
        </span>
      </div>
    </button>
  );
}
