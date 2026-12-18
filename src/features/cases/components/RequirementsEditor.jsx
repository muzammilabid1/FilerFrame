import { useState } from "react";
import { Plus, Sparkles, MessageSquareText, Inbox, ListChecks, Trash2 } from "lucide-react";
import { toast } from "sonner";
import SectionCard from "@/components/common/SectionCard";
import StatusBadge from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inputClass } from "@/components/common/FormField";
import { db, logActivity, useInvalidate } from "@/lib/data";
import { serviceTemplate } from "@/features/cases/config/services";
import RequestBuilderDialog from "@/features/requests/components/RequestBuilderDialog";
import { cn } from "@/lib/utils";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";
import { capitalizeInitial } from "@/lib/format";

const NEXT_STATUS = {
  Missing: "Requested",
  Requested: "Received",
  Received: "Missing",
};

export default function RequirementsEditor({ caseRecord }) {
  const { lawyerName } = usePracticeProfile();
  const invalidate = useInvalidate();
  const [newLabel, setNewLabel] = useState("");
  const [newKind, setNewKind] = useState("document");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const checklist = caseRecord.checklist || [];

  const counts = {
    documents: checklist.filter((item) => item.kind === "document").length,
    questions: checklist.filter((item) => item.kind === "question").length,
    requested: checklist.filter((item) => item.status === "Requested").length,
    received: checklist.filter((item) => item.status === "Received").length,
    missing: checklist.filter((item) => item.status === "Missing").length,
  };

  const persist = async (nextChecklist, message) => {
    const received = nextChecklist.filter((item) => item.status === "Received").length;
    await db.cases.update(caseRecord.id, {
      checklist: nextChecklist,
      progress: nextChecklist.length ? Math.round((received / nextChecklist.length) * 100) : 0,
    });
    await logActivity({
      actor: lawyerName,
      action: message,
      detail: caseRecord.title,
      entity_type: "case",
      entity_id: caseRecord.id,
      client_id: caseRecord.client_id,
      client_name: caseRecord.client_name,
      case_id: caseRecord.id,
    });
    invalidate(["cases", "activity"]);
  };

  const cycle = (label) => {
    const next = checklist.map((item) =>
      item.label === label ? { ...item, status: NEXT_STATUS[item.status] || "Requested" } : item,
    );
    persist(next, "Checklist item updated");
  };

  const toggleRequired = (label) => {
    const next = checklist.map((item) =>
      item.label === label ? { ...item, required: !item.required } : item,
    );
    persist(next, "Checklist requirement changed");
  };

  const removeItem = (label) => {
    persist(
      checklist.filter((item) => item.label !== label),
      "Checklist item removed",
    );
  };

  const addItem = () => {
    if (!newLabel.trim()) return;
    const next = [
      ...checklist,
      {
        label: newLabel.trim(),
        kind: newKind,
        required: true,
        status: "Missing",
      },
    ];
    persist(next, "Custom requirement added");
    setNewLabel("");
  };

  const loadTemplate = () => {
    const template = serviceTemplate(caseRecord.service_type);
    const next = [
      ...template.documents.map((label) => ({
        label,
        kind: "document",
        required: true,
        status: "Missing",
      })),
      ...template.questions.map((label) => ({
        label,
        kind: "question",
        required: true,
        status: "Missing",
      })),
    ];
    persist(next, "Suggested checklist loaded from template");
    toast.success("Suggested checklist loaded");
  };

  return (
    <div className="space-y-4">
      <SectionCard
        title="Intelligent requirements collector"
        subtitle="Suggested from the service type. You can edit it and track requested, received, and missing items."
        action={
          <div className="flex flex-wrap gap-2">
            {!checklist.length && (
              <Button size="sm" variant="outline" onClick={loadTemplate} className="h-8 gap-1 text-[12px]">
                <Sparkles className="h-3.5 w-3.5" /> Load suggested checklist
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPreviewOpen(true)}
              className="h-8 gap-1 text-[12px]"
            >
              <MessageSquareText className="h-3.5 w-3.5" /> Client questionnaire
            </Button>
            <Button
              size="sm"
              onClick={() => setRequestOpen(true)}
              className="h-8 gap-1 bg-ink text-[12px] text-white hover:bg-ink/90"
            >
              <Inbox className="h-3.5 w-3.5" /> Request documents
            </Button>
          </div>
        }
      >
        <div className="mb-3 flex flex-wrap gap-2 text-[11px]">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            {counts.documents} documents
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            {counts.questions} questions
          </span>
          <span className="rounded-full bg-sky-50 px-2.5 py-1 text-sky-700">
            {counts.requested} requested
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
            {counts.received} received
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">
            {counts.missing} missing
          </span>
        </div>

        {checklist.length ? (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {checklist.map((item) => (
              <li key={item.label} className="flex items-center gap-3 px-3 py-2.5">
                <span
                  className={cn(
                    "grid h-6 w-6 shrink-0 place-items-center rounded-md text-[10px] font-semibold",
                    item.kind === "document" ? "bg-indigo-50 text-indigo-600" : "bg-slate-100 text-slate-500",
                  )}
                >
                  {item.kind === "document" ? "DOC" : "Q"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] text-ink">{item.label}</p>
                  <button
                    onClick={() => toggleRequired(item.label)}
                    className="text-[10.5px] text-muted-foreground hover:text-brand-strong"
                  >
                    {item.required ? "Required" : "Optional"} · click to toggle
                  </button>
                </div>
                <button onClick={() => cycle(item.label)} className="shrink-0" title="Change status">
                  <StatusBadge status={item.status} />
                </button>
                <button
                  onClick={() => removeItem(item.label)}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded text-slate-300 hover:bg-rose-50 hover:text-rose-500"
                  aria-label="Remove item"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-slate-50/60 px-4 py-8 text-center">
            <ListChecks className="mx-auto h-5 w-5 text-slate-400" />
            <p className="mt-2 text-[12.5px] font-medium text-ink">No checklist on this case yet</p>
            <p className="mt-1 text-[11.5px] text-muted-foreground">
              Load the suggested workflow for {caseRecord.service_type} and edit it as you need.
            </p>
          </div>
        )}

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            value={newLabel}
            onChange={(event) => setNewLabel(event.target.value)}
            placeholder="Add a custom question or document…"
            className={inputClass}
            onKeyDown={(event) => {
              if (event.key === "Enter") addItem();
            }}
          />
          <select
            value={newKind}
            onChange={(event) => setNewKind(event.target.value)}
            className={`${inputClass} sm:w-[130px]`}
          >
            <option value="document">Document</option>
            <option value="question">Question</option>
          </select>
          <Button
            onClick={addItem}
            className="h-9 shrink-0 gap-1 bg-ink text-[13px] text-white hover:bg-ink/90"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </Button>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          These are customisable workflow templates, not exhaustive legal requirements.
        </p>
      </SectionCard>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Client questionnaire preview</DialogTitle>
            <DialogDescription>
              How {capitalizeInitial(caseRecord.client_name)} would see this checklist in a document request.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                Documents to upload
              </p>
              {(caseRecord.checklist || []).filter((item) => item.kind === "document").length ? (
                <ul className="space-y-1.5">
                  {(caseRecord.checklist || [])
                    .filter((item) => item.kind === "document")
                    .map((item) => (
                      <li
                        key={item.label}
                        className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-[12.5px]"
                      >
                        <span className="h-3.5 w-3.5 shrink-0 rounded border border-slate-300" />
                        <span className="min-w-0 flex-1 truncate text-ink">{item.label}</span>
                        <span className="text-[10px] text-slate-400">
                          {item.required ? "Required" : "Optional"}
                        </span>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="text-[12px] text-muted-foreground">No documents on this checklist.</p>
              )}
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                Questions
              </p>
              {(caseRecord.checklist || []).filter((item) => item.kind === "question").length ? (
                <ul className="space-y-2">
                  {(caseRecord.checklist || [])
                    .filter((item) => item.kind === "question")
                    .map((item) => (
                      <li key={item.label} className="rounded-lg border border-border px-3 py-2">
                        <p className="text-[12.5px] text-ink">{item.label}</p>
                        <div className="mt-1.5 h-7 rounded border border-dashed border-slate-200 bg-slate-50" />
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="text-[12px] text-muted-foreground">No questions on this checklist.</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <RequestBuilderDialog
        open={requestOpen}
        onOpenChange={setRequestOpen}
        clientId={caseRecord.client_id}
        caseId={caseRecord.id}
      />
    </div>
  );
}
