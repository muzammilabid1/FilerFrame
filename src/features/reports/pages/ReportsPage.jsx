"use client";
import { buildReport } from "@/features/reports/lib/build-report";
import { downloadCsv } from "@/features/reports/lib/download-csv";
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
import { fmtDate, isOverdue, pkr } from "@/lib/format";

export default function ReportsPage() {
  const { practiceName } = usePracticeProfile();
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const { data: tasks = [] } = useCollection("tasks", db.tasks);
  const { data: requests = [] } = useCollection("requests", db.requests);
  const { data: notices = [] } = useCollection("notices", db.notices);
  const { data: reconciliations = [] } = useCollection("reconciliations", db.reconciliations);
  const { data: financials = [] } = useCollection("financials", db.financials);

  const [type, setType] = useState("client-summary");
  const [clientId, setClientId] = useState("");
  const [caseId, setCaseId] = useState("");

  const activeClient = clients.find((item) => item.id === (clientId || clients[0]?.id));
  const activeCase =
    cases.find((item) => item.id === caseId) || cases.find((item) => item.client_id === activeClient?.id);
  const definition = REPORT_TYPES.find((item) => item.id === type);

  const report = useMemo(
    () =>
      buildReport({
        type,
        activeClient,
        activeCase,
        cases,
        tasks,
        requests,
        notices,
        reconciliations,
        financials,
        definition,
      }),
    [
      type,
      activeClient,
      activeCase,
      cases,
      tasks,
      requests,
      notices,
      reconciliations,
      financials,
      definition,
    ],
  );

  return (
    <div>
      <PageHeader
        meta="Workpapers"
        title="Reports & workpapers"
        description="Assemble a printable summary from the records already saved against a client or case — no retyping."
      >
        <Button
          variant="outline"
          onClick={() => downloadCsv(report, type)}
          className="h-9 gap-1.5 text-[13px]"
        >
          <FileSpreadsheet className="h-4 w-4" /> Download CSV
        </Button>
        <Button
          onClick={() => downloadPdf(report, type, practiceName)}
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
                  }}
                  className={inputClass}
                >
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11.5px] font-medium text-slate-600">Case (optional)</span>
                <select
                  value={caseId}
                  onChange={(event) => setCaseId(event.target.value)}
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
