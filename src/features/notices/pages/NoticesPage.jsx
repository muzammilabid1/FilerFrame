"use client";
import { buildHref } from "@/lib/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Plus, Search, FileWarning, Sparkles, Save, Clock, SquareCheck } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import StatCard from "@/components/common/StatCard";
import StatusBadge from "@/components/common/StatusBadge";
import SectionCard from "@/components/common/SectionCard";
import EmptyState from "@/components/common/EmptyState";
import NoticeFormDialog from "@/features/notices/components/NoticeFormDialog";
import TaskFormDialog from "@/features/tasks/components/TaskFormDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inputClass, textareaClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate } from "@/lib/data";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";
import { NOTICE_STATUSES } from "@/features/notices/config/notices";
import { capitalizeInitial, daysUntil, fmtDate, isOverdue } from "@/lib/format";

const draftOutline = (notice, practiceName) =>
  [
    "DRAFT RESPONSE OUTLINE. FOR PROFESSIONAL REVIEW",
    "Template generated from the notice record. Not AI-generated, no citations verified, and not to be submitted without review.",
    "",
    "1. Notice particulars",
    `   Notice type: ${notice.notice_type}`,
    `   Reference: ${notice.reference || "-"}`,
    `   Issuing authority: ${notice.authority || "-"}`,
    `   Tax year: ${notice.tax_year}`,
    `   Client received: ${fmtDate(notice.client_received_date)} · Issued: ${fmtDate(notice.issue_date)} · Response due: ${fmtDate(notice.response_deadline)}`,
    "",
    "2. Department's query (as recorded)",
    `   ${notice.summary || "Summarise the department's query here."}`,
    "",
    "3. Facts to be established",
    "   - Taxpayer identity, NTN and filing history for the year.",
    "   - Basis of the declared income and wealth position.",
    "   - Reconciliation of any figure the notice disputes.",
    "",
    "4. Evidence to attach",
    ...(notice.supporting_docs?.length
      ? notice.supporting_docs.map((doc) => `   - ${doc}`)
      : [
          "   - Return and wealth statement for the year.",
          "   - Supporting bank / salary / business records.",
        ]),
    "",
    "5. Requested relief",
    "   Request that the proposed adjustment be reviewed in light of the evidence attached.",
    "",
    "6. Signature block",
    `   For and on behalf of the taxpayer: ${practiceName}.`,
  ].join("\n");

export default function NoticesPage() {
  const { practiceName } = usePracticeProfile();
  const { data: notices = [] } = useCollection("notices", db.notices);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const invalidate = useInvalidate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [activeId, setActiveId] = useState("");
  const [draft, setDraft] = useState("");
  const [submissionNote, setSubmissionNote] = useState("");
  const [docInput, setDocInput] = useState("");
  const [taskOpen, setTaskOpen] = useState(false);

  const active = notices.find((notice) => notice.id === activeId);

  useEffect(() => {
    if (!active) return;
    setDraft(active.draft_response || "");
    setSubmissionNote(active.submission_note || "");
    setDocInput("");
  }, [activeId, active?.draft_response, active?.submission_note]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return notices
      .filter((notice) => {
        const matchesTerm =
          !term ||
          [notice.client_name, notice.notice_type, notice.reference]
            .filter(Boolean)
            .some((value) => value.toLowerCase().includes(term));
        return matchesTerm && (status === "All" || notice.status === status);
      })
      .sort((a, b) => {
        const aDeadline = a.response_deadline
          ? new Date(a.response_deadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        const bDeadline = b.response_deadline
          ? new Date(b.response_deadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        return aDeadline - bDeadline;
      });
  }, [notices, search, status]);

  const stats = useMemo(
    () => ({
      open: notices.filter((notice) => !["Submitted Externally", "Closed"].includes(notice.status)).length,
      evidence: notices.filter((notice) => notice.status === "Evidence Requested").length,
      drafting: notices.filter((notice) => ["Drafting Response", "Awaiting Approval"].includes(notice.status))
        .length,
      urgent: notices.filter((notice) => {
        const diff = daysUntil(notice.response_deadline);
        return diff !== null && diff >= 0 && diff <= 7 && notice.status !== "Closed";
      }).length,
    }),
    [notices],
  );

  const persist = async (patch, action) => {
    await db.notices.update(active.id, patch);
    await logActivity({
      action,
      detail: `${active.notice_type} · ${active.client_name}`,
      entity_type: "notice",
      entity_id: active.id,
      client_id: active.client_id,
      client_name: active.client_name,
      case_id: cases.find((item) => item.id === active.case_id)?.id || "",
    });
    invalidate(["notices", "activity"]);
    toast.success("Notice updated");
  };

  return (
    <div>
      <PageHeader
        meta="Department correspondence"
        title="FBR notices"
        description="Track each notice, its deadline, and its response file in one place. Keep a record of what was submitted externally."
      >
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Plus className="h-4 w-4" /> Record notice
        </Button>
      </PageHeader>

      <p className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-[12px] leading-relaxed text-sky-900">
        This page helps your practice track notices and response work. It does not prepare a legally verified
        response or submit anything to FBR.
      </p>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={FileWarning} label="Open notices" value={stats.open} hint="Awaiting closure" />
        <StatCard
          icon={Clock}
          label="Due within 7 days"
          value={stats.urgent}
          hint="Response deadlines"
          tone="rose"
        />
        <StatCard
          icon={SquareCheck}
          label="Evidence requested"
          value={stats.evidence}
          hint="Waiting on the client"
          tone="amber"
        />
        <StatCard
          icon={Save}
          label="In drafting"
          value={stats.drafting}
          hint="Drafts and approvals"
          tone="indigo"
        />
      </div>

      <div className="surface mb-4 p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search client, notice type or reference…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className={`${inputClass} sm:w-[190px]`}
          >
            <option value="All">All statuses</option>
            {NOTICE_STATUSES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
      </div>

      {rows.length ? (
        <div className="surface overflow-hidden">
          <table className="hidden w-full md:table">
            <thead>
              <tr className="border-b border-border bg-slate-50/60 text-left">
                {[
                  "Client / notice",
                  "Reference",
                  "Tax year",
                  "Received",
                  "Issued",
                  "Response due",
                  "Status",
                  "",
                ].map((heading) => (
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
              {rows.map((notice) => (
                <tr
                  key={notice.id}
                  className="border-b border-border/60 last:border-0 hover:bg-brand-soft/40"
                >
                  <td className="px-4 py-3">
                    <button onClick={() => setActiveId(notice.id)} className="block min-w-0 text-left">
                      <span className="block truncate text-[12.5px] font-medium text-ink">
                        {capitalizeInitial(notice.client_name)}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {notice.notice_type}
                      </span>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-[11.5px] text-slate-600">{notice.reference || "-"}</td>
                  <td className="px-4 py-3 text-[11.5px] text-slate-600">{notice.tax_year}</td>
                  <td className="px-4 py-3 text-[11.5px] text-muted-foreground">
                    {fmtDate(notice.client_received_date)}
                  </td>
                  <td className="px-4 py-3 text-[11.5px] text-muted-foreground">
                    {fmtDate(notice.issue_date)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-[11.5px] ${
                        isOverdue(notice.response_deadline, notice.status)
                          ? "font-medium text-rose-600"
                          : "text-slate-600"
                      }`}
                    >
                      {fmtDate(notice.response_deadline)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={notice.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setActiveId(notice.id)}
                      className="text-[11.5px] font-medium text-brand-strong hover:underline"
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-border md:hidden">
            {rows.map((notice) => (
              <li key={notice.id}>
                <button onClick={() => setActiveId(notice.id)} className="w-full px-4 py-3 text-left">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink">
                      {capitalizeInitial(notice.client_name)}
                    </p>
                    <StatusBadge status={notice.status} />
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {notice.notice_type} · due {fmtDate(notice.response_deadline)}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState
          icon={FileWarning}
          title="No notices match"
          description="Record a notice to start the response file."
        />
      )}

      <Dialog open={!!active} onOpenChange={(open) => !open && setActiveId("")}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          {active && (
            <>
              <DialogHeader>
                <DialogTitle className="text-[16px]">{active.notice_type}</DialogTitle>
                <DialogDescription>
                  <Link
                    href={buildHref("/clients/$clientId", {
                      clientId: active.client_id,
                    })}
                    className="font-medium text-brand-strong hover:underline"
                  >
                    {capitalizeInitial(active.client_name)}
                  </Link>
                  {" · "}
                  {active.reference || "No reference"} · TY {active.tax_year}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["Issuing authority", active.authority],
                    ["Client received", fmtDate(active.client_received_date)],
                    ["Issue date", fmtDate(active.issue_date)],
                    ["Response deadline", fmtDate(active.response_deadline)],
                    ["Related case", cases.find((item) => item.id === active.case_id)?.case_id || "-"],
                    ["Supporting documents", `${active.supporting_docs?.length || 0} attached`],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-[10px] uppercase tracking-[0.1em] text-slate-400">{label}</p>
                      <p className="mt-0.5 text-[12px] text-ink">{value || "-"}</p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
                  <span className="text-[11.5px] font-medium text-slate-600">Status</span>
                  <select
                    value={active.status}
                    onChange={(event) =>
                      persist({ status: event.target.value }, `Notice marked ${event.target.value}`)
                    }
                    className={`${inputClass} h-8 w-[190px] text-[12px]`}
                  >
                    {NOTICE_STATUSES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setTaskOpen(true)}
                    className="ml-auto h-8 gap-1 text-[11.5px]"
                  >
                    <SquareCheck className="h-3.5 w-3.5" /> Create related task
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(active);
                      setFormOpen(true);
                    }}
                    className="h-8 text-[11.5px]"
                  >
                    Edit details
                  </Button>
                </div>

                <SectionCard title="What the notice asks for" bodyClassName="p-0">
                  <p className="px-4 py-3 text-[12.5px] leading-relaxed text-slate-600">
                    {active.summary || "No summary recorded."}
                  </p>
                </SectionCard>

                <SectionCard
                  title="Supporting evidence"
                  subtitle="Documents the response will rely on"
                  bodyClassName="space-y-2"
                >
                  <ul className="space-y-1.5">
                    {(active.supporting_docs || []).map((doc) => (
                      <li
                        key={doc}
                        className="flex items-center justify-between rounded-lg border border-border px-3 py-1.5 text-[12px]"
                      >
                        <span className="truncate text-ink">{doc}</span>
                        <button
                          onClick={() =>
                            persist(
                              {
                                supporting_docs: (active.supporting_docs || []).filter(
                                  (item) => item !== doc,
                                ),
                              },
                              "Supporting evidence removed",
                            )
                          }
                          className="ml-2 text-[10.5px] text-slate-400 hover:text-rose-500"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                    {!(active.supporting_docs || []).length && (
                      <li className="text-[12px] text-muted-foreground">No evidence listed yet.</li>
                    )}
                  </ul>
                  <div className="flex gap-2">
                    <input
                      value={docInput}
                      onChange={(event) => setDocInput(event.target.value)}
                      placeholder="e.g. Bank statement for Jul 2025 to Jun 2026"
                      className={`${inputClass} text-[12px]`}
                    />

                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 shrink-0 text-[12px]"
                      onClick={() => {
                        if (!docInput.trim()) return;
                        persist(
                          {
                            supporting_docs: [...(active.supporting_docs || []), docInput.trim()],
                          },
                          "Supporting evidence added",
                        );
                        setDocInput("");
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Draft response"
                  subtitle="Template outline only. A professional must review every sentence."
                  action={
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDraft(draftOutline(active, practiceName))}
                      className="h-8 gap-1 text-[11.5px]"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Insert outline
                    </Button>
                  }
                  bodyClassName="space-y-2"
                >
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    className={`${textareaClass} min-h-[190px] font-mono text-[11.5px]`}
                    placeholder="Draft the response here, or insert the template outline and edit it."
                  />

                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      onClick={() => persist({ draft_response: draft }, "Draft response saved")}
                      className="h-8 gap-1 bg-ink text-[12px] text-white hover:bg-ink/90"
                    >
                      <Save className="h-3.5 w-3.5" /> Save draft
                    </Button>
                  </div>
                </SectionCard>

                <SectionCard title="External submission record" subtitle="What was actually filed, and when">
                  <textarea
                    value={submissionNote}
                    onChange={(event) => setSubmissionNote(event.target.value)}
                    className={`${textareaClass} min-h-[70px]`}
                    placeholder="e.g. Response submitted through IRIS on 28 Nov by the client; acknowledgement reference recorded."
                  />

                  <div className="mt-2 flex justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        persist(
                          {
                            submission_note: submissionNote,
                            status: "Submitted Externally",
                          },
                          "External submission recorded",
                        )
                      }
                      className="h-8 text-[12px]"
                    >
                      Record submission
                    </Button>
                  </div>
                  <p className="mt-2 text-[10.5px] text-muted-foreground">
                    The portal never files anything with FBR. This only records what the practice or client
                    submitted through official channels.
                  </p>
                </SectionCard>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <NoticeFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        notice={editing}
      />

      <TaskFormDialog
        open={taskOpen}
        onOpenChange={setTaskOpen}
        fixedClientId={active?.client_id}
        fixedCaseId={active?.case_id}
      />
    </div>
  );
}
