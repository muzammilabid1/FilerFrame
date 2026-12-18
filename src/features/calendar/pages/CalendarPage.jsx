"use client";
import { useMemo, useState } from "react";

import { ChevronLeft, ChevronRight, Plus, CalendarDays, Clock, Bell, Filter } from "lucide-react";
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import PageHeader from "@/components/common/PageHeader";
import SectionCard from "@/components/common/SectionCard";
import StatusBadge from "@/components/common/StatusBadge";
import DeadlineFormDialog from "@/features/calendar/components/DeadlineFormDialog";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { db, useCollection } from "@/lib/data";
import { DEADLINE_CATEGORIES } from "@/features/calendar/config/categories";
import { buildCalendarEntries } from "@/features/calendar/lib/calendar-events";
import { capitalizeInitial, daysUntil, fmtDate, formatLinkedTitle } from "@/lib/format";
import { buildHref } from "@/lib/navigation";

const CATEGORY_DOT = {
  "Income Tax": "bg-brand",
  "Sales Tax": "bg-indigo-500",
  "Withholding Tax": "bg-sky-500",
  "SECP Compliance": "bg-violet-500",
  "Provincial Tax": "bg-amber-500",
  "Client Deadline": "bg-rose-400",
};

export default function CalendarPage() {
  const { data: deadlines = [] } = useCollection("deadlines", db.deadlines);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const router = useRouter();
  const [view, setView] = useState("month");
  const [cursor, setCursor] = useState(new Date());
  const [categories, setCategories] = useState(DEADLINE_CATEGORIES);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [editing, setEditing] = useState(null);

  const visible = useMemo(
    () => buildCalendarEntries({ deadlines, cases }).filter((entry) => categories.includes(entry.category)),
    [deadlines, cases, categories],
  );

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor, { weekStartsOn: 1 });
    const end = endOfWeek(cursor, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursor]);

  const eventsOn = (date) =>
    visible.filter((deadline) => deadline.date && isSameDay(parseISO(deadline.date), date));

  const upcoming = useMemo(
    () =>
      visible
        .filter(
          (deadline) =>
            deadline.caseStatus !== "Completed" &&
            daysUntil(deadline.date) !== null &&
            daysUntil(deadline.date) >= 0,
        )
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 6),
    [visible],
  );

  const overdue = useMemo(
    () =>
      visible.filter(
        (deadline) => deadline.caseStatus !== "Completed" && (daysUntil(deadline.date) ?? 0) < 0,
      ),
    [visible],
  );

  const toggleCategory = (category) =>
    setCategories((current) =>
      current.includes(category) ? current.filter((item) => item !== category) : [...current, category],
    );

  const openNew = (date) => {
    setEditing(null);
    setSelectedDate(date ? format(date, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"));
    setDialogOpen(true);
  };

  const openEdit = (deadline) => {
    setEditing(deadline);
    setSelectedDate(deadline.date);
    setDialogOpen(true);
  };

  const openEvent = (event) => {
    if (event.source === "case") {
      router.push(buildHref("/cases/$caseId", { caseId: event.caseId }));
      return;
    }
    openEdit(event);
  };

  const move = (direction) => {
    setCursor((current) =>
      view === "month"
        ? direction > 0
          ? addMonths(current, 1)
          : subMonths(current, 1)
        : direction > 0
          ? addWeeks(current, 1)
          : subWeeks(current, 1),
    );
  };

  return (
    <div>
      <PageHeader
        meta="Compliance calendar"
        title="Deadlines"
        description="Track statutory, client and internal dates in one calendar. Confirm statutory due dates against current law."
      >
        <div className="flex rounded-lg border border-border bg-white p-0.5">
          {["month", "week"].map((option) => (
            <button
              key={option}
              onClick={() => setView(option)}
              className={`rounded-md px-2.5 py-1.5 text-[12px] font-medium capitalize ${
                view === option ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
        <Button
          onClick={() => openNew()}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Plus className="h-4 w-4" /> Add deadline
        </Button>
      </PageHeader>

      <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] leading-relaxed text-amber-900">
        Dates are entered by your practice or linked to a case. FilerFrame does not automatically update
        statutory deadlines; verify them against current law.
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Filter className="h-3.5 w-3.5 text-slate-400" />
        {DEADLINE_CATEGORIES.map((category) => (
          <button
            key={category}
            onClick={() => toggleCategory(category)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              categories.includes(category)
                ? "border-border bg-white text-ink"
                : "border-dashed border-border text-slate-400"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${CATEGORY_DOT[category]}`} />
            {category}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <SectionCard
          title={
            view === "month" ? format(cursor, "MMMM yyyy") : `Week of ${format(weekDays[0], "d MMM yyyy")}`
          }
          subtitle={`${visible.length} deadlines in this view`}
          action={
            <div className="flex items-center gap-1">
              <button
                onClick={() => move(-1)}
                className="grid h-7 w-7 place-items-center rounded-md border border-border text-slate-500 hover:bg-slate-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setCursor(new Date())}
                className="h-7 rounded-md border border-border px-2 text-[11px] text-slate-600 hover:bg-slate-50"
              >
                Today
              </button>
              <button
                onClick={() => move(1)}
                className="grid h-7 w-7 place-items-center rounded-md border border-border text-slate-500 hover:bg-slate-50"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          }
          bodyClassName="p-3 sm:p-4"
        >
          {view === "month" ? (
            <>
              <div className="mb-1 grid grid-cols-7">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                  <div
                    key={day}
                    className="px-1 py-1 text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400"
                  >
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {monthDays.map((day) => {
                  const events = eventsOn(day);
                  const isToday = isSameDay(day, new Date());
                  return (
                    <button
                      key={day.toISOString()}
                      onClick={() => openNew(day)}
                      className={`gradient-hover min-h-[76px] rounded-lg border p-1.5 text-left transition-colors hover:border-brand/40 ${
                        isSameMonth(day, cursor)
                          ? "border-border bg-white"
                          : "border-transparent bg-slate-50/50"
                      }`}
                    >
                      <span
                        className={`inline-grid h-5 w-5 place-items-center rounded-full text-[10.5px] font-medium ${
                          isToday
                            ? "bg-ink text-white"
                            : isSameMonth(day, cursor)
                              ? "text-slate-600"
                              : "text-slate-300"
                        }`}
                      >
                        {format(day, "d")}
                      </span>
                      <div className="mt-1 space-y-0.5">
                        {events.slice(0, 2).map((event) => (
                          <span
                            key={event.id}
                            onClick={(clickEvent) => {
                              clickEvent.stopPropagation();
                              openEvent(event);
                            }}
                            className="flex items-center gap-1 truncate rounded px-1 py-0.5 text-[9.5px] text-slate-600 hover:bg-white"
                          >
                            <span
                              className={`h-1 w-1 shrink-0 rounded-full ${CATEGORY_DOT[event.category]}`}
                            />
                            <span className="truncate">{formatLinkedTitle(event.title, event.client_name)}</span>
                          </span>
                        ))}
                        {events.length > 2 && (
                          <span className="px-1 text-[9px] text-slate-400">+{events.length - 2} more</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="grid gap-2 sm:grid-cols-7">
              {weekDays.map((day) => (
                <div key={day.toISOString()} className="rounded-xl border border-border p-2">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                      {format(day, "EEE")}
                    </p>
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-full text-[10.5px] ${
                        isSameDay(day, new Date()) ? "bg-ink text-white" : "text-slate-500"
                      }`}
                    >
                      {format(day, "d")}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {eventsOn(day).map((event) => (
                      <button
                        key={event.id}
                        onClick={() => openEvent(event)}
                        className="w-full rounded-md bg-slate-50 px-1.5 py-1 text-left hover:bg-brand-soft"
                      >
                        <p className="truncate text-[10.5px] font-medium text-ink">{formatLinkedTitle(event.title, event.client_name)}</p>
                        <p className="truncate text-[9px] text-slate-500">
                          {event.source === "case" ? "Tax case · " : ""}
                          {event.client_name ? capitalizeInitial(event.client_name) : "Practice-wide"}
                        </p>
                      </button>
                    ))}
                    <button
                      onClick={() => openNew(day)}
                      className="w-full rounded-md border border-dashed border-border py-1 text-[9.5px] text-slate-400 hover:border-brand/40 hover:text-brand-strong"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Upcoming" subtitle="Next six entries" bodyClassName="p-0">
            <ul className="divide-y divide-border">
              {upcoming.map((deadline) => {
                const diff = daysUntil(deadline.date);
                return (
                  <li key={deadline.id}>
                    <button
                      onClick={() => openEvent(deadline)}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-slate-50"
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${CATEGORY_DOT[deadline.category]}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-medium text-ink">
                          {formatLinkedTitle(deadline.title, deadline.client_name)}
                        </span>
                        <span className="block truncate text-[10.5px] text-muted-foreground">
                          {deadline.source === "case" ? "Tax case · " : ""}
                          {deadline.client_name ? capitalizeInitial(deadline.client_name) : "Practice-wide"} · {fmtDate(deadline.date)}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-medium ${
                          diff <= 2 ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {diff === 0 ? "Today" : `${diff}d`}
                      </span>
                    </button>
                  </li>
                );
              })}
              {!upcoming.length && (
                <li className="px-4 py-6 text-center text-[12px] text-muted-foreground">Nothing upcoming.</li>
              )}
            </ul>
          </SectionCard>

          <SectionCard
            title="Overdue"
            subtitle="Escalate these first"
            action={
              <span className="num rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-600">
                {overdue.length}
              </span>
            }
            bodyClassName="p-0"
          >
            {overdue.length ? (
              <ul className="divide-y divide-border">
                {overdue.slice(0, 5).map((deadline) => (
                  <li key={deadline.id}>
                    <button
                      onClick={() => openEvent(deadline)}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-rose-50/40"
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-medium text-ink">
                          {formatLinkedTitle(deadline.title, deadline.client_name)}
                        </span>
                        <span className="block text-[10.5px] text-muted-foreground">
                          {fmtDate(deadline.date)}
                        </span>
                      </span>
                      <StatusBadge status="Overdue" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-center text-[12px] text-muted-foreground">Nothing overdue.</p>
            )}
          </SectionCard>

          <SectionCard title="Reminders" subtitle="How future automation would work">
            <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <p className="text-[11.5px] leading-relaxed text-slate-600">
                The Reminder Queue includes client follow-ups and open case due dates. WhatsApp reminders are
                prepared manually; nothing is sent automatically.
              </p>
            </div>
          </SectionCard>
        </div>
      </div>

      <DeadlineFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        deadline={editing}
        defaultDate={selectedDate}
      />
    </div>
  );
}
