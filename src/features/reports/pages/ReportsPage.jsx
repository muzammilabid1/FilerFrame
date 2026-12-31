"use client";
import { buildReport } from "@/features/reports/lib/build-report";
import { downloadCsv } from "@/features/reports/lib/download-csv";
import { downloadXlsx } from "@/features/reports/lib/download-xlsx";
import { downloadPdf } from "@/features/reports/lib/download-pdf";
import { useMemo, useState } from "react";

import { Download, FileText, FileSpreadsheet } from "lucide-react";
import PageHeader from "@/components/common/PageHeader";
import SectionCard from "@/components/common/SectionCard";
import ReportPreview from "@/features/reports/components/ReportPreview";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/common/FormField";
import { db, useCollection } from "@/lib/data";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";
import { REPORT_TYPES } from "@/features/reports/config/report-types";
import { capitalizeInitial, fmtDate, isOverdue, pkr } from "@/lib/format";

export default function ReportsPage() {
  const { practiceName } = usePracticeProfile();
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const { data: tasks = [] } = useCollection("tasks", db.tasks);
  const { data: requests = [] } = useCollection("requests", db.requests);
  const { data: notices = [] } = useCollection("notices", db.notices);
  const { data: reconciliations = [] } = useCollection("reconciliations", db.reconciliations);
  const { data: financials = [] } = useCollection("financials", db.financials);
  const { data: documents = [] } = useCollection("documents", db.documents);

  const [type, setType] = useState("client-summary");
  const [clientId, setClientId] = useState("");
  const [caseId, setCaseId] = useState("");
  const [documentId, setDocumentId] = useState("");

  const activeClient = clients.find((item) => item.id === (clientId || clients[0]?.id));
  const acceptedDocuments = documents.filter(
    (item) =>
      item.status === "Accepted" &&
      item.extraction_status === "Approved" &&
      item.client_id === activeClient?.id &&
      (!caseId || item.case_id === caseId),
  );
  const activeDocument = acceptedDocuments.find((item) => item.id === documentId) || acceptedDocuments[0];
  const activeCase =
    type === "accepted-extraction"
      ? cases.find((item) => item.id === activeDocument?.case_id)
      : cases.find(
          (item) =>
            item.id === caseId && (!activeClient || item.client_id === activeClient.id),
        ) || cases.find((item) => item.client_id === activeClient?.id);
  const definition = REPORT_TYPES.find((item) => item.id === type);

  const report = useMemo(
    () =>
      buildReport({
        type,
        activeClient,
        activeCase,
        caseId,
        cases,
        tasks,
        requests,
        notices,
        reconciliations,
        financials,
        definition,
        activeDocument,
      }),
    [
      type,
      activeClient,
      activeCase,
      caseId,
      cases,
      tasks,
      requests,
      notices,
      reconciliations,
      financials,
      definition,
      activeDocument,
    ],
  );

  return (
    <div>
      <PageHeader
        meta="Workpapers"
        title="Reports & workpapers"
        description="Assemble a printable summary from records already saved against a client or case. No retyping is needed."
      >
        <Button
          variant="outline"
          onClick={() => downloadCsv(report, report.fileName || type)}
          disabled={type === "accepted-extraction" && !activeDocument}
          className="h-9 gap-1.5 text-[13px]"
        >
          <FileSpreadsheet className="h-4 w-4" /> Download CSV
        </Button>
        <Button
          variant="outline"
          onClick={() => downloadXlsx(report, report.fileName || type)}
          disabled={type === "accepted-extraction" && !activeDocument}
          className="h-9 gap-1.5 text-[13px]"
        >
          <FileSpreadsheet className="h-4 w-4" /> Download Excel
        </Button>
        <Button
          onClick={() => downloadPdf(report, report.fileName || type, practiceName)}
          disabled={type === "accepted-extraction" && !activeDocument}
          className="h-9 gap-1.5 bg-ink text-[13px] text-white hover:bg-ink/90"
        >
          <Download className="h-4 w-4" /> Download PDF
        </Button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <SectionCard title="Report builder" subtitle="Choose a report and its subject">
            <div className="space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Report type</span>
                <select value={type} onChange={(event) => setType(event.target.value)} className={inputClass}>
                  {REPORT_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Client</span>
                <select
                  value={clientId || activeClient?.id || ""}
                  onChange={(event) => {
                    setClientId(event.target.value);
                    setCaseId("");
                    setDocumentId("");
                  }}
                  className={inputClass}
                >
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
                  value={caseId}
                  onChange={(event) => {
                    setCaseId(event.target.value);
                    setDocumentId("");
                  }}
                  className={inputClass}
                >
                  <option value="">All cases for this client</option>
                  {cases
                    .filter((item) => item.client_id === (clientId || activeClient?.id))
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.case_id} · {item.service_type}
                      </option>
                    ))}
                </select>
              </label>
              {type === "accepted-extraction" && (
                <label className="block">
                  <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">
                    Accepted document
                  </span>
                  <select
                    value={activeDocument?.id || ""}
                    onChange={(event) => setDocumentId(event.target.value)}
                    className={inputClass}
                    disabled={!acceptedDocuments.length}
                  >
                    {acceptedDocuments.length ? (
                      acceptedDocuments.map((document) => (
                        <option key={document.id} value={document.id}>
                          {document.name}
                        </option>
                      ))
                    ) : (
                      <option value="">No accepted documents for this selection</option>
                    )}
                  </select>
                  {!acceptedDocuments.length && (
                    <span className="mt-1 block text-[10.5px] text-muted-foreground">
                      Accept a document review in AI Document Reader before building this workpaper.
                    </span>
                  )}
                </label>
              )}
            </div>
            <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-medium text-slate-600">Included in every report</p>
              <ul className="space-y-1 text-[11px] text-slate-500">
                <li>• Practice name and reporting date</li>
                <li>• Case status and progress where relevant</li>
                <li>• A reminder to verify figures before sharing</li>
              </ul>
            </div>
          </SectionCard>

          <SectionCard title="Report library" subtitle="What each report answers" bodyClassName="p-0">
            <ul className="divide-y divide-border">
              {REPORT_TYPES.map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => setType(item.id)}
                    className={`flex w-full items-center gap-2 px-4 py-2.5 text-left text-[12px] ${
                      type === item.id
                        ? "bg-brand-soft/60 font-medium text-brand-strong"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>

        <ReportPreview report={report} />
      </div>
    </div>
  );
}
