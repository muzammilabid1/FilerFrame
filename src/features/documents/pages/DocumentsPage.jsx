"use client";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Search, FolderOpen, Upload, Eye, Download, FileText, Trash2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inputClass, textareaClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate } from "@/lib/data";
import { privateFileUrl, uploadPrivateFile } from "@/lib/data/files";
import { DOC_CATEGORIES, DOC_STATUSES } from "@/features/documents/config/documents";
import { capitalizeInitial, fmtDate } from "@/lib/format";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";

export default function DocumentsPage() {
  const { lawyerName } = usePracticeProfile();
  const { data: documents = [] } = useCollection("documents", db.documents);
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const invalidate = useInvalidate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [category, setCategory] = useState("All");
  const [preview, setPreview] = useState(null);
  const [signedUrl, setSignedUrl] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewStatus, setReviewStatus] = useState("Under Review");
  const [uploading, setUploading] = useState(false);
  const [view, setView] = useState("active");
  const [trashedDocuments, setTrashedDocuments] = useState([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const [permanentDeletingId, setPermanentDeletingId] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    client_id: "",
    case_id: "",
    doc_type: "",
    category: "Income Proof",
  });

  const loadTrash = useCallback(async () => {
    setTrashLoading(true);
    try {
      const response = await fetch("/api/documents/trash", { credentials: "same-origin" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Trash could not be loaded");
      setTrashedDocuments(result);
    } catch (error) {
      toast.error(error.message || "Trash could not be loaded");
    } finally {
      setTrashLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === "trash") void loadTrash();
  }, [view, loadTrash]);

  const moveToTrash = async (doc) => {
    if (!window.confirm(`Move “${doc.name}” to Trash? You can restore it later.`)) return;
    try {
      const response = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/trash`, {
        method: "POST",
        credentials: "same-origin",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Document could not be moved to Trash");
      await invalidate(["documents", "requests", "activity"]);
      if (preview?.id === doc.id) setPreview(null);
      toast.success("Document moved to Trash. You can restore it from the Trash tab.");
    } catch (error) {
      toast.error(error.message || "Document could not be moved to Trash");
    }
  };

  const restoreFromTrash = async (doc) => {
    try {
      const response = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/restore`, {
        method: "POST",
        credentials: "same-origin",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Document could not be restored");
      setTrashedDocuments((current) => current.filter((item) => item.id !== doc.id));
      await invalidate(["documents", "requests", "activity"]);
      toast.success("Document restored to the active document list.");
    } catch (error) {
      toast.error(error.message || "Document could not be restored");
    }
  };

  const permanentlyDelete = async (doc) => {
    const fileWarning = doc.has_file ? " Its uploaded file will also be permanently removed." : "";
    if (!window.confirm(`Permanently delete “${doc.name}”? This cannot be undone.${fileWarning}`)) return;
    setPermanentDeletingId(doc.id);
    try {
      const response = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/permanent`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Document could not be permanently deleted");
      setTrashedDocuments((current) => current.filter((item) => item.id !== doc.id));
      await invalidate(["documents", "requests", "activity"]);
      toast.success("Document permanently deleted");
    } catch (error) {
      toast.error(error.message || "Document could not be permanently deleted");
    } finally {
      setPermanentDeletingId("");
    }
  };

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (view === "active" ? documents : trashedDocuments)
      .filter((doc) => {
        const matchesTerm =
          !term ||
          [doc.name, doc.client_name, doc.doc_type, doc.category]
            .filter(Boolean)
            .some((value) => value.toLowerCase().includes(term));
        return (
          matchesTerm &&
          (view === "trash" || status === "All" || doc.status === status) &&
          (view === "trash" || category === "All" || doc.category === category)
        );
      })
      .sort(
        (a, b) =>
          new Date(view === "trash" ? b.deleted_at : b.created_date) -
          new Date(view === "trash" ? a.deleted_at : a.created_date),
      );
  }, [documents, trashedDocuments, view, search, status, category]);

  const openPreview = async (doc) => {
    setPreview(doc);
    setReviewNotes(doc.notes || "");
    setReviewStatus(doc.status === "Requested" ? "Received" : doc.status);
    setSignedUrl("");
    if (doc.has_file) setSignedUrl(privateFileUrl(doc.id));
  };

  const saveReview = async () => {
    await db.documents.update(preview.id, {
      status: reviewStatus,
      notes: reviewNotes,
    });
    await logActivity({
      action: "Document reviewed",
      detail: `${preview.name} → ${reviewStatus}`,
      entity_type: "document",
      entity_id: preview.id,
      client_id: preview.client_id,
      client_name: preview.client_name,
      case_id: cases.find((item) => item.id === preview.case_id)?.id || "",
    });
    invalidate(["documents", "activity"]);
    toast.success("Document review saved");
    setPreview(null);
  };

  const uploadDocument = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !uploadForm.client_id) {
      toast.error("Select a client before uploading");
      return;
    }
    setUploading(true);
    try {
      const { file_uri } = await uploadPrivateFile(file);
      const client = clients.find((item) => item.id === uploadForm.client_id);
      const linkedCase = cases.find((item) => item.id === uploadForm.case_id);
      await db.documents.create({
        name: file.name,
        client_id: uploadForm.client_id,
        client_name: client?.name || "",
        case_id: uploadForm.case_id,
        doc_type: uploadForm.doc_type || "Supporting document",
        category: uploadForm.category,
        status: "Received",
        uploaded_by: lawyerName,
        file_uri,
        source_uploaded: true,
        extraction_status: "Not analyzed",
      });
      await logActivity({
        action: "Document uploaded",
        detail: file.name,
        entity_type: "document",
        client_id: uploadForm.client_id,
        client_name: client?.name || "",
        case_id: linkedCase?.id || "",
      });
      await invalidate(["documents", "activity"]);
      setUploadOpen(false);
      setUploadForm({
        client_id: "",
        case_id: "",
        doc_type: "",
        category: "Income Proof",
      });
      toast.success("Document stored privately");
    } catch (error) {
      toast.error(error?.message || "File could not be stored");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  return (
    <div>
      <PageHeader
        meta="Document management"
        title="Documents"
        description="One organised library instead of WhatsApp threads and desktop folders. Every file is tied to a client and a case."
      >
        {view === "active" && (
          <Button variant="outline" onClick={() => setUploadOpen(true)} className="h-9 gap-1.5 text-[13px]">
            <Upload className="h-4 w-4" /> Upload document
          </Button>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Document views">
        <button
          type="button"
          role="tab"
          aria-selected={view === "active"}
          onClick={() => setView("active")}
          className={`rounded-xl px-4 py-2 text-[12px] font-medium ${view === "active" ? "bg-ink text-white" : "surface text-slate-600 hover:bg-brand-soft/50"}`}
        >
          Active documents ({documents.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "trash"}
          onClick={() => setView("trash")}
          className={`rounded-xl px-4 py-2 text-[12px] font-medium ${view === "trash" ? "bg-ink text-white" : "surface text-slate-600 hover:bg-brand-soft/50"}`}
        >
          Trash ({trashedDocuments.length})
        </button>
      </div>

      {view === "active" && (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {DOC_STATUSES.map((item) => {
            const count = documents.filter((doc) => doc.status === item).length;
            return (
              <button
                key={item}
                onClick={() => setStatus(status === item ? "All" : item)}
                className={`surface p-3 text-left transition-all hover:-translate-y-0.5 ${
                  status === item ? "ring-2 ring-brand/30" : ""
                }`}
              >
                <p className="num font-heading text-[19px] font-semibold leading-none text-ink">{count}</p>
                <p className="mt-1 truncate text-[10.5px] text-muted-foreground">{item}</p>
              </button>
            );
          })}
        </div>
      )}

      {view === "active" && (
        <div className="surface mb-4 p-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search document, client or type…"
                className={`${inputClass} pl-9`}
              />
            </div>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className={`${inputClass} lg:w-[170px]`}
            >
              <option value="All">All statuses</option>
              {DOC_STATUSES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className={`${inputClass} lg:w-[170px]`}
            >
              <option value="All">All categories</option>
              {DOC_CATEGORIES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {view === "trash" && trashLoading ? (
        <div className="surface p-8 text-center text-[13px] text-muted-foreground">Loading Trash…</div>
      ) : rows.length ? (
        <div className="surface overflow-hidden">
          <table className="hidden w-full md:table">
            <thead>
              <tr className="border-b border-border bg-slate-50/60 text-left">
                {[
                  "Document",
                  "Client",
                  "Category",
                  "Uploaded by",
                  view === "trash" ? "Moved to Trash" : "Date",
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
              {rows.map((doc) => (
                <tr key={doc.id} className="border-b border-border/60 last:border-0 hover:bg-brand-soft/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium text-ink">{doc.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{doc.doc_type}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[11.5px] text-slate-600">{capitalizeInitial(doc.client_name)}</td>
                  <td className="px-4 py-3 text-[11.5px] text-slate-600">{doc.category}</td>
                      <td className="px-4 py-3 text-[11.5px] text-slate-600">{capitalizeInitial(doc.uploaded_by)}</td>
                  <td className="px-4 py-3 text-[11.5px] text-muted-foreground">
                    {fmtDate(view === "trash" ? doc.deleted_at : doc.created_date)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={doc.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {view === "active" ? (
                      <div className="inline-flex items-center gap-3">
                        <button
                          onClick={() => openPreview(doc)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-brand-strong hover:underline"
                        >
                          <Eye className="h-3.5 w-3.5" /> Review
                        </button>
                        <button
                          onClick={() => moveToTrash(doc)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-rose-700 hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Move to Trash
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-3">
                        <button
                          onClick={() => restoreFromTrash(doc)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-brand-strong hover:underline"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Restore
                        </button>
                        <button
                          onClick={() => permanentlyDelete(doc)}
                          disabled={permanentDeletingId === doc.id}
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-rose-700 hover:underline disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {permanentDeletingId === doc.id ? "Deleting…" : "Delete permanently"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-border md:hidden">
            {rows.map((doc) => (
              <li key={doc.id} className="px-4 py-3">
                <button onClick={() => view === "active" && openPreview(doc)} className="w-full text-left">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink">{doc.name}</p>
                    <StatusBadge status={doc.status} />
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {capitalizeInitial(doc.client_name)} · {doc.doc_type} · {fmtDate(doc.created_date)}
                  </p>
                </button>
                <div className="mt-2 pl-1">
                  {view === "active" ? (
                    <button
                      onClick={() => moveToTrash(doc)}
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Move to Trash
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        onClick={() => restoreFromTrash(doc)}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-brand-strong"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Restore
                      </button>
                      <button
                        onClick={() => permanentlyDelete(doc)}
                        disabled={permanentDeletingId === doc.id}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-rose-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {permanentDeletingId === doc.id ? "Deleting…" : "Delete permanently"}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState
          icon={FolderOpen}
          title={view === "trash" ? "Trash is empty" : "No documents match"}
          description={
            view === "trash"
              ? "Restore a document or permanently delete it and its uploaded file."
              : "Adjust the filters, or request documents from a case."
          }
        />
      )}

      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="pr-6 text-[15px]">{preview?.name}</DialogTitle>
            <DialogDescription>
              {capitalizeInitial(preview?.client_name)} · {preview?.doc_type}
            </DialogDescription>
          </DialogHeader>

          {preview && (
            <div className="space-y-4">
              <div className="rounded-xl border border-dashed border-border bg-slate-50 p-4 text-center">
                {signedUrl && /\.(png|jpe?g|webp|gif)$/i.test(preview.name) ? (
                  <img
                    src={signedUrl}
                    alt={preview.name}
                    className="mx-auto max-h-56 rounded-lg object-contain"
                  />
                ) : (
                  <>
                    <FileText className="mx-auto h-7 w-7 text-slate-400" />
                    <p className="mt-2 text-[12px] text-slate-600">
                      {signedUrl ? "File available for download" : "No file attached"}
                    </p>
                    {signedUrl && (
                      <a
                        href={signedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-strong hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" /> Open file
                      </a>
                    )}
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-[12px]">
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">Category</p>
                  <p className="text-ink">{preview.category}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">Uploaded by</p>
                  <p className="text-ink">{capitalizeInitial(preview.uploaded_by)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">Linked case</p>
                  <p className="text-ink">
                    {cases.find((item) => item.id === preview.case_id)?.case_id || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">Received</p>
                  <p className="text-ink">{fmtDate(preview.created_date)}</p>
                </div>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Review status</span>
                <select
                  value={reviewStatus}
                  onChange={(event) => setReviewStatus(event.target.value)}
                  className={inputClass}
                >
                  {DOC_STATUSES.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Review notes</span>
                <textarea
                  value={reviewNotes}
                  onChange={(event) => setReviewNotes(event.target.value)}
                  className={`${textareaClass} min-h-[80px]`}
                  placeholder="e.g. Salary certificate matches declared income. Accepted."
                />
              </label>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPreview(null)}>
                  Close
                </Button>
                <Button onClick={saveReview} className="bg-ink text-white hover:bg-ink/90">
                  Save review
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload a document</DialogTitle>
            <DialogDescription>
              Files are stored in private storage and are available only through authorized practice access.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Client</span>
              <select
                value={uploadForm.client_id}
                onChange={(event) =>
                  setUploadForm((current) => ({
                    ...current,
                    client_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select client</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {capitalizeInitial(client.name)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Case (optional)</span>
              <select
                value={uploadForm.case_id}
                onChange={(event) =>
                  setUploadForm((current) => ({
                    ...current,
                    case_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">No case</option>
                {cases
                  .filter((item) => item.client_id === uploadForm.client_id)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.case_id} · {item.service_type}
                    </option>
                  ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Document type</span>
                <input
                  value={uploadForm.doc_type}
                  onChange={(event) =>
                    setUploadForm((current) => ({
                      ...current,
                      doc_type: event.target.value,
                    }))
                  }
                  className={inputClass}
                  placeholder="e.g. Bank statement"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Category</span>
                <select
                  value={uploadForm.category}
                  onChange={(event) =>
                    setUploadForm((current) => ({
                      ...current,
                      category: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  {DOC_CATEGORIES.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">File</span>
              <input
                type="file"
                onChange={uploadDocument}
                disabled={uploading}
                className="w-full rounded-lg border border-dashed border-border bg-slate-50 px-3 py-2 text-[12px] file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-2.5 file:py-1.5 file:text-[11.5px] file:text-white"
              />

              <span className="mt-1 block text-[10.5px] text-muted-foreground">
                Stored in private practice storage.
              </span>
            </label>
            {uploading && <p className="text-[12px] text-brand-strong">Uploading and saving record…</p>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
