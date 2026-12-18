import {
  Users,
  Briefcase,
  FileText,
  Inbox,
  SquareCheck,
  FileWarning,
  CalendarDays,
  ChartColumn,
  Activity,
} from "lucide-react";
import { capitalizeInitial, capitalizeNameInText, relative } from "@/lib/format";

const ICONS = {
  client: Users,
  case: Briefcase,
  document: FileText,
  request: Inbox,
  task: SquareCheck,
  notice: FileWarning,
  deadline: CalendarDays,
  report: ChartColumn,
};

export default function ActivityFeed({ items = [], limit = 8 }) {
  const sorted = [...items]
    .sort((a, b) => new Date(b.occurred_at || b.created_date) - new Date(a.occurred_at || a.created_date))
    .slice(0, limit);

  if (!sorted.length) {
    return <p className="py-8 text-center text-[12.5px] text-muted-foreground">No activity recorded yet.</p>;
  }

  return (
    <ol className="relative space-y-4">
      <span className="absolute left-[15px] top-2 bottom-2 w-px bg-border" aria-hidden />
      {sorted.map((item) => {
        const Icon = ICONS[item.entity_type] || Activity;
        return (
          <li key={item.id} className="relative flex gap-3">
            <span className="z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-white text-slate-500">
              <Icon className="h-[15px] w-[15px]" strokeWidth={1.9} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-[12.5px] font-medium text-ink">{item.action}</p>
              <p className="truncate text-[11.5px] text-muted-foreground">
                {capitalizeNameInText(item.detail, item.client_name)}
              </p>
              <p className="mt-0.5 text-[10.5px] text-slate-400">
                {capitalizeInitial(item.actor)} · {relative(item.occurred_at || item.created_date)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
