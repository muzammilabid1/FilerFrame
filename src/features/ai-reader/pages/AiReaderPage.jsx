"use client";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  ScanText,
  Search,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  Check,
  FileText,
  Lock,
  Save,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import SectionCard from "@/components/common/SectionCard";
import EmptyState from "@/components/common/EmptyState";
import ExtractionReviewTable from "@/features/ai-reader/components/ExtractionReviewTable";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate } from "@/lib/data";
import { useAuth } from "@/features/auth/components/AuthProvider";
import { fmtDate } from "@/lib/format";
import { extractDocument } from "@/features/ai-reader/services/extraction";
import {
  canAccept,
  hydrateFields,
  preserveReviewedFields,
  reviewSummary,
  toReviewFields,
  undecidedRequired,
} from "@/features/ai-reader/lib/extraction";

export default function AiReaderPage() {
  const {
    data: documents = [],
    error: documentsError,
    isError: documentsLoadFailed,
    isLoading: documentsLoading,
    isFetching: documentsFetching,
    refetch: refreshDocuments,
  } = useCollection("documents", db.documents, {}, undefined, {
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
  const { user } = useAuth();
  const reviewer = user?.name || user?.email || "Practice owner";
  const invalidate = useInvalidate();
  const analyze = extractDocument;

  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [fields, setFields] = useState([]);
  const [method, setMethod] = useState("None");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const manuallySelected = useRef(false);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return documents
      .filter(
        (doc) =>
          !term ||
          [doc.name, doc.doc_type, doc.client_name]
            .filter(Boolean)
            .some((value) => value.toLowerCase().includes(term)),
      )
      .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
  }, [documents, search]);

  const selected = documents.find((doc) => doc.id === selectedId) || rows[0];

  useEffect(() => {
    if (!manuallySelected.current && rows[0]) setSelectedId(rows[0].id);
  }, [rows]);

  useEffect(() => {
    if (!selected) return;
    const hasPriorReview = selected.extracted_fields?.some((field) =>
      ["Approved", "Corrected", "Rejected", "Not Applicable"].includes(field.status),
    );
    const staleFailedPlaceholders = selected.extraction_status === "Failed" && !hasPriorReview;
    setFields(
      hydrateFields(staleFailedPlaceholders ? [] : selected.extracted_fields, selected.doc_type, {
        dynamic: true,
      }),
    );
    setMethod(selected.extraction_method || "None");
    setError(selected.extraction_error || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const summary = reviewSummary(fields);
  const attached = !!selected?.has_file;
  const accepted = selected?.status === "Accepted";

  const persistFields = async (patch) => {
    await db.documents.update(selected.id, patch);
    invalidate(["documents", "activity", "cases"]);
  };

  const runExtraction = async () => {
    if (!selected || busy) return;
    setError("");

    if (!attached) {
      setError("Attach a document file before starting extraction.");
      return;
    }

    setBusy(true);
    try {
      const res = await analyze({ data: { documentId: selected.id } });
      if (!res?.ok) {
        const previousSuccessfulFields =
          selected.extraction_status === "Extracted" &&
          Array.isArray(selected.extracted_fields) &&
          selected.extracted_fields.length > 0;
        if (previousSuccessfulFields) {
          const previousError = `Re-analysis failed. The previous successful extraction is still shown. ${res?.error || "Please try again later."}`;
          setFields(
            hydrateFields(selected.extracted_fields, selected.doc_type, {
              dynamic: true,
            }),
          );
          setMethod(selected.extraction_method || "Live AI");
          setError(previousError);
          await persistFields({
            extraction_status: "Extracted",
            extraction_method: selected.extraction_method || "Live AI",
            extraction_error: previousError,
          });
          toast.error("Re-analysis failed; the previous result was kept");
          return;
        }
        // Keep the required labels on screen so the lawyer can type what the AI
        // could not read instead of the fields disappearing.
        const placeholders = preserveReviewedFields([], selected.extracted_fields);
        setFields(placeholders);
        setMethod("None");
        setError(res?.detail ? `${res.error} (${res.detail})` : res?.error || "Extraction failed.");
        await persistFields({
          extracted_fields: placeholders,
          extraction_status: "Failed",
          extraction_method: "None",
          extraction_error: res?.error || "Extraction failed.",
        });
        toast.error("AI extraction was not completed");
        return;
      }
      const next = preserveReviewedFields(
        toReviewFields(res.fields, res.detectedType || selected.doc_type, { dynamic: true }),
        selected.extracted_fields,
      );
      setFields(next);
      setMethod("Live AI");
      await persistFields({
        extracted_fields: next,
        extraction_status: "Extracted",
        extraction_method: "Live AI",
        extraction_model: res.model || "automatic",
        extraction_error: "",
        extracted_at: new Date().toISOString(),
        status: accepted ? "Under Review" : selected.status,
      });
      const missingRequired = next.filter((row) => row.required && row.missing).length;
      if (missingRequired) {
        toast.warning(
          `${missingRequired} extracted value${missingRequired > 1 ? "s are" : " is"} blank. Enter the value from the source or mark it not applicable.`,
        );
      } else {
        toast.success(`Read ${next.length} fields from the uploaded file — review each one`);
      }
    } finally {
      setBusy(false);
    }
  };

  const decide = (label, status) =>
    setFields((current) =>
      current.map((field) =>
        field.label === label
          ? {
              ...field,
              status,
              corrected_value:
                status === "Corrected" ? field.corrected_value || field.value : field.corrected_value,
            }
          : field,
      ),
    );

  const correct = (label, value) =>
    setFields((current) =>
      current.map((field) =>
        field.label === label
          ? {
              ...field,
              corrected_value: value,
              status: value.trim() ? "Corrected" : "Pending",
            }
          : field,
      ),
    );

  const stampReview = (next) =>
    next.map((field) =>
      field.status === "Pending"
        ? field
        : {
            ...field,
            reviewed_by: reviewer,
            reviewed_at: new Date().toISOString(),
          },
    );

  const saveProgress = async () => {
    if (!selected) return;
    setSaving(true);
    const next = stampReview(fields);
    setFields(next);
    await persistFields({
      extracted_fields: next,
      extraction_status: method === "Simulated" ? "Simulated" : "In review",
      status: "Under Review",
      reviewed_by: reviewer,
      reviewed_at: new Date().toISOString(),
    });
    await logActivity({
      action: "Extraction review saved",
      detail: `${selected.name} · ${summary.approved} approved, ${summary.corrected} corrected, ${summary.requiredPending} fields still need a decision`,
      entity_type: "document",
      entity_id: selected.id,
      client_id: selected.client_id,
      client_name: selected.client_name,
      case_id: selected.case_id,
    });
    setSaving(false);
    toast.success("Review saved — the document stays open for further checks");
  };

  const acceptDocument = async () => {
    if (!selected) return;
    if (!canAccept(fields)) {
      toast.error(`${undecidedRequired(fields).length} required field(s) still need a decision`);
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const next = stampReview(fields);
    setFields(next);
    await persistFields({
      extracted_fields: next,
      extraction_status: "Approved",
      status: "Accepted",
      reviewed_by: reviewer,
      reviewed_at: now,
      accepted_by: reviewer,
      accepted_at: now,
    });
    await logActivity({
      action: "Document accepted after review",
      detail: `${selected.name} · ${summary.required} extracted fields reviewed (${method === "Live AI" ? "AI extraction" : "manual review"})`,
      entity_type: "document",
      entity_id: selected.id,
      client_id: selected.client_id,
      client_name: selected.client_name,
      case_id: selected.case_id,
    });
    setSaving(false);
    toast.success("Document accepted — approved values are kept on the client and case");
  };

  const reopen = async () => {
    await persistFields({
      status: "Under Review",
      extraction_status: "In review",
    });
    toast.success("Review re-opened");
  };

  return (
    <div>
      <PageHeader
        meta="Assisted review"
        title="AI Document Reader"
        description="Uploaded client files are read by the configured AI service, then every field is confirmed by the lawyer before it counts."
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p className="text-[11.5px] leading-relaxed text-amber-800">
          <span className="font-semibold">Nothing is filed automatically.</span> AI output is a draft for
          professional review. Labels are taken from the uploaded document, and every extracted field needs a
          decision before acceptance. AI can misread figures, so check the source file; extracted values are
          preserved for comparison.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <SectionCard
          title="Documents"
          subtitle={`${rows.length} records`}
          action={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={documentsFetching}
              onClick={() => refreshDocuments()}
              className="h-7 gap-1.5 px-2 text-[11px]"
              aria-label="Refresh documents"
            >
              <RefreshCw className={`h-3 w-3 ${documentsFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          }
          bodyClassName="p-0"
        >
          <div className="border-b border-border p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search documents…"
                className={`${inputClass} h-8 pl-8 text-[12px]`}
              />
            </div>
          </div>
          <ul className="max-h-[520px] divide-y divide-border overflow-y-auto">
            {documentsLoadFailed && (
              <li className="m-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-800">
                <p className="font-medium">Could not load your documents.</p>
                <p className="mt-1 break-words">{documentsError?.message || "Please try again."}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={documentsFetching}
                  onClick={() => refreshDocuments()}
                  className="mt-2 h-7 bg-white px-2 text-[11px]"
                >
                  Try again
                </Button>
              </li>
            )}
            {rows.map((doc) => (
              <li key={doc.id}>
                <button
                  onClick={() => {
                    manuallySelected.current = true;
                    setSelectedId(doc.id);
                  }}
                  className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors ${
                    selected?.id === doc.id ? "bg-brand-soft/60" : "hover:bg-slate-50"
                  }`}
                >
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-slate-400 ring-1 ring-border">
                    <FileText className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-medium text-ink">{doc.name}</span>
                    <span className="block truncate text-[10.5px] text-muted-foreground">
                      {doc.doc_type} · {doc.client_name}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                      {doc.has_file ? (
                        <>
                          <Lock className="h-2.5 w-2.5" />
                          {doc.uploaded_by === "Client (portal)" ? "Client portal upload" : "Private file"}
                        </>
                      ) : (
                        "No file attached"
                      )}
                    </span>
                  </span>
                  {doc.extraction_status === "Approved" && (
                    <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  )}
                </button>
              </li>
            ))}
            {!rows.length && !documentsLoadFailed && (
              <li className="px-3 py-6 text-center text-[12px] text-muted-foreground">
                {documentsLoading
                  ? "Loading documents…"
                  : "No documents yet. Upload one from the Documents page."}
              </li>
            )}
          </ul>
        </SectionCard>

        {selected ? (
          <div className="space-y-4">
            <SectionCard
              title={selected.name}
              subtitle={`${selected.client_name} · ${selected.doc_type} · added ${fmtDate(selected.created_date)}`}
              action={
                <Button
                  onClick={runExtraction}
                  disabled={busy || !attached}
                  className="h-8 gap-1.5 bg-ink text-[12px] text-white hover:bg-ink/90"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {busy
                    ? "Reading file…"
                    : attached
                      ? fields.length
                        ? "Re-read with AI"
                        : "Analyze with AI"
                      : "Attach a file first"}
                </Button>
              }
            >
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium ring-1 ring-inset ${
                    method === "Live AI"
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                      : method === "Simulated"
                        ? "bg-amber-50 text-amber-700 ring-amber-200"
                        : "bg-slate-50 text-slate-600 ring-slate-200"
                  }`}
                >
                  {method === "Live AI" ? (
                    <ShieldCheck className="h-3 w-3" />
                  ) : (
                    <ShieldAlert className="h-3 w-3" />
                  )}
                  {method === "Live AI"
                    ? "Live AI extraction — read from the uploaded file"
                    : method === "Simulated"
                      ? "Legacy sample data — not AI output"
                      : selected.extraction_status === "Failed"
                        ? "Last extraction failed"
                        : "Not analyzed"}
                </span>
                {selected.extraction_model && method === "Live AI" && (
                  <span className="text-[10.5px] text-muted-foreground">
                    model: {selected.extraction_model}
                  </span>
                )}
                {selected.extracted_at && (
                  <span className="text-[10.5px] text-muted-foreground">
                    read{" "}
                    {new Date(selected.extracted_at).toLocaleString("en-GB", {
                      timeZone: "Asia/Karachi",
                    })}
                  </span>
                )}
                {accepted && (
                  <span className="text-[10.5px] font-medium text-emerald-700">
                    Accepted by {selected.accepted_by}
                  </span>
                )}
              </div>

              {error && (
                <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11.5px] text-rose-700">
                  {error}
                </p>
              )}

              {busy ? (
                <div className="space-y-2 py-6">
                  {[0, 1, 2, 3].map((row) => (
                    <div key={row} className="h-9 animate-pulse rounded-lg bg-slate-100" />
                  ))}
                  <p className="pt-2 text-center text-[11.5px] text-muted-foreground">
                    Sending the private file to the model and reading its contents…
                  </p>
                </div>
              ) : fields.length ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11.5px] text-muted-foreground">
                      {summary.total} fields · {summary.approved} approved · {summary.corrected} corrected ·{" "}
                      {summary.rejected} rejected · {summary.notApplicable} not applicable ·{" "}
                      <span className="font-medium text-ink">
                        {summary.requiredPending} fields still need a decision
                      </span>
                      {summary.missingRequired > 0 && (
                        <span className="font-medium text-amber-700">
                          {" "}
                          · {summary.missingRequired} extracted values are blank
                        </span>
                      )}
                    </p>
                    {accepted && (
                      <Button size="sm" variant="outline" onClick={reopen} className="h-7 text-[11.5px]">
                        Re-open review
                      </Button>
                    )}
                  </div>

                  <ExtractionReviewTable fields={fields} onDecide={decide} onCorrect={correct} />

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5">
                    <p className="max-w-md text-[11px] text-slate-500">
                      {canAccept(fields)
                        ? "Every required field has a decision. Saving keeps the correction history; accepting locks the document as reviewed."
                        : "Save progress at any time. The document cannot be accepted while required fields are undecided."}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        onClick={saveProgress}
                        disabled={saving}
                        variant="outline"
                        className="h-8 gap-1.5 text-[12px]"
                      >
                        <Save className="h-3.5 w-3.5" /> Save progress
                      </Button>
                      <Button
                        onClick={acceptDocument}
                        disabled={saving || !canAccept(fields)}
                        className="h-8 gap-1.5 bg-ink text-[12px] text-white hover:bg-ink/90 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" /> Accept document
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center">
                  <ScanText className="mx-auto h-7 w-7 text-slate-300" />
                  <p className="mt-2 text-[13px] font-medium text-ink">
                    {attached
                      ? selected.extraction_status === "Failed"
                        ? "The last extraction failed"
                        : "This file has not been analyzed yet"
                      : "No file is attached to this document"}
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-[11.5px] text-muted-foreground">
                    {attached
                      ? selected.extraction_status === "Failed"
                        ? "Nothing was extracted. The error above explains why. Your uploaded file remains available, so you can try again after the issue is resolved."
                        : "Analyzing reads the uploaded file and creates review labels from values printed on it."
                      : "Upload the source document before asking AI to read it. No sample values are generated."}
                  </p>
                  <Button
                    onClick={runExtraction}
                    disabled={busy || !attached}
                    className="mt-4 h-9 gap-1.5 bg-ink text-[12.5px] text-white hover:bg-ink/90"
                  >
                    <Sparkles className="h-4 w-4" /> {attached ? "Analyze with AI" : "Attach a file first"}
                  </Button>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Why this matters"
              subtitle="The value of assisted extraction in a tax practice"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  [
                    "Less retyping",
                    "Salary, bank and withholding figures come off the file instead of being typed in.",
                  ],
                  [
                    "Nothing hidden",
                    "Every value keeps its source page, confidence and the original extractor output.",
                  ],
                  ["Audit trail", "Reviewer, decision time and corrections stay with the client and case."],
                ].map(([title, text]) => (
                  <div key={title} className="rounded-xl border border-border p-3">
                    <p className="text-[12px] font-semibold text-ink">{title}</p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        ) : (
          <EmptyState icon={ScanText} title="Select a document" description="Choose a document to review." />
        )}
      </div>
    </div>
  );
}
