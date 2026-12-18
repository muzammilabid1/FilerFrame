"use client";
import { buildHref } from "@/lib/navigation";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ArrowLeft, Upload, Check, CircleCheck, ShieldAlert, Paperclip, Lock, Info } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { db, useInvalidate } from "@/lib/data";
import { uploadPrivateFile } from "@/lib/data/files";
import { usePreviewData } from "@/features/client-portal/lib/preview";
import { requestStatusFromItems, syncCaseChecklist } from "@/features/cases/lib/checklist";
import { capitalizeInitial, fmtDate, formatLinkedTitle, initials } from "@/lib/format";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";

export default function ClientPreviewPage() {
  const { requestId } = useParams();
  const { data, isLoading } = usePreviewData(requestId);
  const invalidate = useInvalidate();
  const { practiceName } = usePracticeProfile();

  const request = data?.request;
  const linkedCase = data?.linkedCase;

  const [items, setItems] = useState([]);
  const [answers, setAnswers] = useState({});
  const [uploading, setUploading] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!request) return;
    setItems(request.items || []);
    const initial = {};
    (request.questions || []).forEach((question) => {
      initial[question.question] = question.answer || "";
    });
    setAnswers(initial);
    setSubmitted(request.status === "Submitted");
  }, [request?.id]);

  if (isLoading) return <div className="surface h-64 animate-pulse" />;
  if (data?.missing) {
    return (
      <div className="surface p-8 text-center">
        <p className="font-heading text-[15px] font-semibold text-ink">This document request was not found</p>
        <p className="mt-1 text-[12.5px] text-muted-foreground">
          The link may be incomplete, or the request may have been removed.
        </p>
      </div>
    );
  }

  const received = items.filter((item) => ["Received", "Not Applicable"].includes(item.status)).length;
  const total = items.length || 1;
  const percent = Math.round((received / total) * 100);

  const saveRequest = (patch) => db.requests.update(request.id, patch);

  const uploadFor = async (label, file) => {
    if (!file) return;
    setUploading(label);
    try {
      const { file_uri } = await uploadPrivateFile(file);
      const uploadedAt = new Date().toISOString();

      await db.documents.create({
        name: file.name,
        filename: file.name,
        client_id: request.client_id,
        client_name: request.client_name,
        case_id: request.case_id || "",
        request_id: request.id,
        checklist_label: label,
        doc_type: label,
        category: "Client upload",
        status: "Received",
        uploaded_by: `${request.client_name} (client upload)`,
        file_uri,
        uploaded_at: uploadedAt,
        source_uploaded: true,
        extraction_status: "Not analyzed",
        extraction_method: "None",
      });

      const nextItems = (items.length ? items : request.items || []).map((item) =>
        item.label === label ? { ...item, status: "Received" } : item,
      );
      const status = requestStatusFromItems(nextItems);
      setItems(nextItems);
      await saveRequest({
        items: nextItems,
        status,
        submitted_date: uploadedAt.slice(0, 10),
      });

      // Reflect the single upload on the case straight away, even if other items are still missing.
      await syncCaseChecklist(linkedCase, [label]);

      await db.activity.create({
        occurred_at: uploadedAt,
        actor: `${request.client_name} (client)`,
        action: "Client uploaded a document",
        detail: `${file.name} · ${label}`,
        entity_type: "document",
        entity_id: request.id,
        client_id: request.client_id,
        client_name: request.client_name,
        case_id: linkedCase?.id || "",
      });

      invalidate(["requests", "documents", "activity", "cases", "clients"]);
      toast.success(`${label} uploaded`);
    } catch (error) {
      toast.error(error?.message || "The file could not be uploaded. Please try again.");
    } finally {
      setUploading("");
    }
  };

  const submit = async () => {
    setSaving(true);
    try {
      const answered = (request.questions || []).map((question) => ({
        ...question,
        answer: answers[question.question] || "",
      }));
      const status = requestStatusFromItems(items);
      await saveRequest({
        items,
        questions: answered,
        status,
        submitted_date: new Date().toISOString().slice(0, 10),
      });

      const receivedLabels = items.filter((item) => item.status === "Received").map((item) => item.label);
      await syncCaseChecklist(linkedCase, receivedLabels);

      const done = receivedLabels.length;
      await db.activity.create({
        occurred_at: new Date().toISOString(),
        actor: `${request.client_name} (client)`,
        action: "Client submitted document request",
        detail: `${request.client_name} · ${done}/${items.length} documents · ${status}`,
        entity_type: "request",
        entity_id: request.id,
        client_id: request.client_id,
        client_name: request.client_name,
        case_id: linkedCase?.id || "",
      });

      invalidate(["requests", "documents", "activity", "cases", "clients"]);
      setSubmitted(status === "Submitted");
      toast.success(
        status === "Submitted" ? "Submission saved to the practice portal" : "Partial submission saved",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="-mx-4 -my-6 min-h-screen bg-slate-50 sm:-mx-6 lg:-mx-8 lg:-my-8">
      <div className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            href={buildHref("/requests/$requestId", { requestId: request.id })}
            className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to lawyer view
          </Link>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[10.5px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
            <ShieldAlert className="h-3 w-3" /> Staff preview · sign-in required
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-strong text-[11px] font-semibold text-white">
            {initials(practiceName)}
          </span>
          <div>
            <p className="font-heading text-[13.5px] font-semibold text-ink">{practiceName}</p>
            <p className="text-[10.5px] text-muted-foreground">
              Document request · {request.case_title || "no linked case"}
            </p>
          </div>
        </div>

        {submitted ? (
          <div className="surface p-8 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <CircleCheck className="h-7 w-7" />
            </span>
            <h2 className="mt-4 font-heading text-[19px] font-semibold text-ink">
              Thank you. Your information was submitted.
            </h2>
            <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-muted-foreground">
              {received} of {items.length} documents reached the practice. The practice can now review your
              file and will contact you if anything else is needed.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link
                href={buildHref("/requests/$requestId", {
                  requestId: request.id,
                })}
              >
                <Button variant="outline">Back to lawyer view</Button>
              </Link>
              <Link href="/documents">
                <Button className="bg-ink text-white hover:bg-ink/90">See submitted files</Button>
              </Link>
            </div>
            <p className="mt-6 text-[10.5px] text-muted-foreground">
              This is a staff preview. Share the secure client portal link generated for the request so your
              client can verify their email. Files uploaded here are stored privately for your practice.
            </p>
          </div>
        ) : (
          <>
            <div className="surface mb-4 p-5">
              <h1 className="font-heading text-[20px] font-semibold text-ink">
                Assalam-o-Alaikum, {capitalizeInitial(request.client_name)}
              </h1>
              <p className="mt-1 text-[12.5px] text-muted-foreground">
                {formatLinkedTitle(request.title, request.client_name)}
                {linkedCase ? ` · ${linkedCase.service_type}` : ""} · reply by {fmtDate(request.due_date)}
              </p>
              <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-[12.5px] leading-relaxed text-slate-700">
                {request.message}
              </pre>
              <div className="mt-4 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-brand transition-all"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <span className="num text-[11.5px] font-medium text-ink">
                  {received}/{items.length} complete
                </span>
              </div>
            </div>

            {(request.questions || []).length > 0 && (
              <div className="surface mb-4 p-5">
                <h2 className="font-heading text-[14.5px] font-semibold text-ink">A few quick questions</h2>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  Your answers are saved with this request so the practice can prepare your filing.
                </p>
                <div className="mt-3 space-y-3">
                  {(request.questions || []).map((question) => (
                    <label key={question.question} className="block">
                      <span className="mb-1 block text-[12px] font-medium text-slate-700">
                        {question.question}
                      </span>
                      <input
                        value={answers[question.question] || ""}
                        onChange={(event) =>
                          setAnswers((current) => ({
                            ...current,
                            [question.question]: event.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-input bg-white px-3 text-[12.5px] text-ink focus:border-brand/50 focus:outline-none focus:ring-2 focus:ring-brand/20"
                        placeholder="Type your answer"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="surface p-5">
              <h2 className="font-heading text-[14.5px] font-semibold text-ink">Documents requested</h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                <Lock className="h-3 w-3" /> Upload clear copies, such as images or PDFs. Files are stored privately
                for the practice.
              </p>
              <ul className="mt-3 space-y-2">
                {items.map((item) => {
                  const done = item.status === "Received";
                  return (
                    <li
                      key={item.label}
                      className={`flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5 ${
                        done ? "border-emerald-200 bg-emerald-50/50" : "border-border"
                      }`}
                    >
                      <span
                        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] ${
                          done ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : <Paperclip className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-medium text-ink">{item.label}</p>
                        <p className="text-[10.5px] text-muted-foreground">
                          {done
                            ? "Uploaded · waiting for review"
                            : item.required !== false
                              ? "Required"
                              : "Optional"}
                          {item.status === "Replacement Required" ? " · replacement requested" : ""}
                        </p>
                      </div>
                      <label className="shrink-0">
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg,.webp"
                          className="hidden"
                          onChange={(event) => uploadFor(item.label, event.target.files?.[0])}
                          disabled={uploading === item.label}
                        />

                        <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-slate-600 hover:border-brand/40 hover:text-brand-strong">
                          <Upload className="h-3 w-3" />
                          {uploading === item.label ? "Uploading…" : done ? "Replace" : "Upload"}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>

              <Button
                onClick={submit}
                disabled={saving || !!uploading}
                className="mt-4 h-10 w-full gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
              >
                <CircleCheck className="h-4 w-4" />
                {saving ? "Submitting…" : "Submit information"}
              </Button>
              <p className="mt-2 flex items-start justify-center gap-1.5 text-center text-[10.5px] text-muted-foreground">
                <Info className="mt-0.5 h-3 w-3 shrink-0" />
                This staff preview requires an active account. Send clients the separate secure, time-limited
                portal link from the request page.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
