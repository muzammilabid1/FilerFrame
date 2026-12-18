import { useMemo, useState } from "react";
import { Copy, Check, FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { capitalizeInitial, fmtDate, formatLinkedTitle } from "@/lib/format";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";

export default function CaseSummaryDialog({
  open,
  onOpenChange,
  caseRecord,
  client,
  documents = [],
  requests = [],
  tasks = [],
}) {
  const [copied, setCopied] = useState(false);
  const { practiceName } = usePracticeProfile();

  const summary = useMemo(() => {
    if (!caseRecord) return "";
    const outstanding = (caseRecord.checklist || []).filter((item) => item.status !== "Received");
    const lines = [
      "CASE SUMMARY",
      practiceName,
      "",
      `Case: ${caseRecord.case_id}: ${formatLinkedTitle(caseRecord.title, caseRecord.client_name)}`,
      `Client: ${capitalizeInitial(caseRecord.client_name)}${client?.ntn ? ` (NTN ${client.ntn})` : ""}`,
      `Service: ${caseRecord.service_type} · Tax year ${caseRecord.tax_year}`,
      `Priority: ${caseRecord.priority}`,
      `Status: ${caseRecord.status} · Progress: ${caseRecord.progress || 0}%`,
      `Start: ${fmtDate(caseRecord.start_date)} · Due: ${fmtDate(caseRecord.due_date)}`,
      "",
      "SCOPE",
      caseRecord.description || "No description recorded.",
      "",
      "OUTSTANDING REQUIREMENTS",
      outstanding.length
        ? outstanding
            .map(
              (item) =>
                `- [${item.status}] ${item.kind === "document" ? "Document" : "Question"}: ${item.label}`,
            )
            .join("\n")
        : "- None. All checklist items received.",
      "",
      "DOCUMENTS ON FILE",
      documents.length
        ? documents.map((doc) => `- ${doc.name} (${doc.doc_type}), ${doc.status}`).join("\n")
        : "- No documents attached.",
      "",
      "CLIENT REQUESTS",
      requests.length
        ? requests
            .map(
              (request) =>
                `- ${request.title}, ${request.status} (${
                  (request.items || []).filter((item) => item.status === "Received").length
                }/${(request.items || []).length} received)`,
            )
            .join("\n")
        : "- No document requests sent.",
      "",
      "TASKS",
      tasks.length
        ? tasks.map((task) => `- ${task.title}, ${task.status}, due ${fmtDate(task.due_date)}`).join("\n")
        : "- No tasks recorded.",
      "",
      "INTERNAL NOTES",
      caseRecord.notes || "None.",
      "",
      "Internal workpaper. Verify details before sharing. This summary is not a filed return or professional advice.",
    ];
    return lines.join("\n");
  }, [caseRecord, client, documents, requests, tasks, practiceName]);

  const copy = async () => {
    await navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-brand-strong" /> Case summary
          </DialogTitle>
          <DialogDescription>
            Assembled from the records saved for this case. Review the details before sharing.
          </DialogDescription>
        </DialogHeader>
        <pre className="max-h-[52vh] overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-mono text-[11.5px] leading-relaxed text-slate-700">
          {summary}
        </pre>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onClick={copy} className="gap-1.5 bg-ink text-white hover:bg-ink/90">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy summary"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
