"use client";
import { useMemo, useState } from "react";

import { Copy, Check, HelpCircle, History, FileText, ArrowUpRight, ArrowDownRight, Plus } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/common/PageHeader";
import SectionCard from "@/components/common/SectionCard";
import EmptyState from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/common/FormField";
import { db, logActivity, useCollection, useInvalidate } from "@/lib/data";
import { capitalizeInitial, fmtDate, pkr } from "@/lib/format";
import { financialReviewForClient } from "@/lib/financial-review";
import FinancialRecordFormDialog from "@/features/tax-history/components/FinancialRecordFormDialog";

export default function TaxHistoryPage() {
  const { data: clients = [] } = useCollection("clients", db.clients);
  const { data: financials = [] } = useCollection("financials", db.financials);
  const { data: documents = [] } = useCollection("documents", db.documents);
  const { data: cases = [] } = useCollection("cases", db.cases);
  const [clientId, setClientId] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmingId, setConfirmingId] = useState("");
  const [addRecordOpen, setAddRecordOpen] = useState(false);
  const invalidate = useInvalidate();

  const activeId = clientId || clients[0]?.id || "";
  const client = clients.find((item) => item.id === activeId);
  const {
    confirmedRecords: records,
    unconfirmedRecords,
    unconfirmedCount,
  } = useMemo(() => financialReviewForClient(financials, activeId), [financials, activeId]);
  const years = useMemo(
    () => Array.from(new Set(records.map((record) => record.tax_year))).sort(),
    [records],
  );

  const items = useMemo(() => {
    const map = new Map();
    records.forEach((record) => {
      const key = `${record.category} · ${record.label}`;
      if (!map.has(key))
        map.set(key, {
          key,
          label: record.label,
          category: record.category,
          values: {},
          sources: {},
          detail: record.detail,
        });
      map.get(key).values[record.tax_year] = record.amount;
      map.get(key).sources[record.tax_year] = record.source;
    });
    return Array.from(map.values()).sort((a, b) => a.category.localeCompare(b.category));
  }, [records]);

  const questions = useMemo(() => {
    if (years.length < 2) return [];
    const latest = years[years.length - 1];
    const previous = years[years.length - 2];
    const list = [];
    items.forEach((item) => {
      const before = item.values[previous];
      const now = item.values[latest];
      const hadPreviousValue = before !== undefined && before !== null;
      const hasLatestValue = now !== undefined && now !== null;
      if (hadPreviousValue && !hasLatestValue) {
        list.push(`Is ${item.label.toLowerCase()} no longer applicable in tax year ${latest}?`);
      } else if (
        hadPreviousValue &&
        hasLatestValue &&
        before !== 0 &&
        Math.abs((now - before) / before) > 0.15
      ) {
        list.push(
          `Confirm the change in ${item.label.toLowerCase()} from ${pkr(before)} (TY ${previous}) to ${pkr(now)} (TY ${latest}).`,
        );
      }
    });
    list.push(`Has the employer or business changed since tax year ${previous}?`);
    list.push(`Were any new bank accounts opened during tax year ${latest}?`);
    list.push(`Was any property purchased or sold during tax year ${latest}?`);
    return list.slice(0, 7);
  }, [items, years]);

  const copyQuestions = async () => {
    await navigator.clipboard.writeText(questions.map((question) => `• ${question}`).join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    toast.success("Questions copied for the client request");
  };

  const confirmFinancialRecord = async (record) => {
    setConfirmingId(record.id);
    try {
      await db.financials.update(record.id, { confirmed: true });
      invalidate(["financials", "activity"]);
      try {
        await logActivity({
          action: "Financial record confirmed",
          detail: `${record.label} · TY ${record.tax_year} · ${pkr(record.amount)}`,
          entity_type: "financial",
          entity_id: record.id,
          client_id: record.client_id,
          client_name: record.client_name || client?.name,
        });
      } catch {
        toast.error("The value was confirmed, but its activity entry could not be saved.");
        return;
      }
      invalidate(["activity"]);
      toast.success("Financial record confirmed and added to tax history");
    } catch (error) {
      toast.error(error.message || "Financial record could not be confirmed");
    } finally {
      setConfirmingId("");
    }
  };

  const priorDocuments = documents
    .filter((doc) => doc.client_id === activeId)
    .sort((a, b) => new Date(a.created_date) - new Date(b.created_date))
    .slice(0, 6);
  const priorCases = cases
    .filter((item) => item.client_id === activeId)
    .sort((a, b) => String(a.tax_year).localeCompare(String(b.tax_year)));

  return (
    <div>
      <PageHeader
        meta="Institutional memory"
        title="Client tax history"
        description="Confirmed figures from earlier years, so the same information is not collected twice or assumed to still be accurate."
      >
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <select
            value={activeId}
            onChange={(event) => setClientId(event.target.value)}
            className={`${inputClass} h-10 w-full text-[12.5px] sm:w-[240px]`}
            aria-label="Choose client for tax history"
          >
            {clients.map((item) => (
              <option key={item.id} value={item.id}>
                {capitalizeInitial(item.name)}
              </option>
            ))}
          </select>
          <Button onClick={() => setAddRecordOpen(true)} disabled={!client} className="h-10 gap-1.5">
            <Plus className="h-4 w-4" /> Add value
          </Button>
        </div>
      </PageHeader>

      <FinancialRecordFormDialog
        open={addRecordOpen}
        onOpenChange={setAddRecordOpen}
        client={client}
        records={financials}
      />

      {unconfirmedRecords.length > 0 && (
        <SectionCard
          title="Records to review"
          subtitle="Check each figure against its source before confirming it. Confirmed values appear in reports and tax history."
          className="mb-4"
        >
          <ul className="space-y-2">
            {unconfirmedRecords.map((record) => (
              <li
                key={record.id}
                className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold text-ink">{record.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    {record.category || "Other"} · TY {record.tax_year} · {pkr(record.amount)}
                    {record.source ? ` · Source: ${record.source}` : ""}
                    {record.detail ? ` · ${record.detail}` : ""}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={confirmingId === record.id}
                  onClick={() => confirmFinancialRecord(record)}
                  className="shrink-0 border-amber-300 bg-white text-[11.5px]"
                >
                  {confirmingId === record.id ? "Saving…" : "Mark confirmed"}
                </Button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-amber-900">
            Only confirm figures you have personally checked with the client or source document.
          </p>
        </SectionCard>
      )}

      {!records.length ? (
        <EmptyState
          icon={History}
          title={
            unconfirmedCount ? "No confirmed historical figures yet" : "No historical figures for this client"
          }
          description={
            unconfirmedCount
              ? `${unconfirmedCount} unconfirmed record${unconfirmedCount === 1 ? " is" : "s are"} excluded until reviewed.`
              : "Add a figure from a prior-year return or supporting document using Add value."
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {unconfirmedCount > 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] leading-relaxed text-amber-900">
                {unconfirmedCount} unconfirmed financial record{unconfirmedCount === 1 ? " is" : "s are"}{" "}
                hidden from this comparison until reviewed.
              </p>
            )}
            <SectionCard
              title="Year-on-year comparison"
              subtitle={`${client?.name} · ${years.length} tax years on file`}
              bodyClassName="p-0"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px]">
                  <thead>
                    <tr className="border-b border-border bg-slate-50/60 text-left">
                      <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                        Item
                      </th>
                      {years.map((year) => (
                        <th
                          key={year}
                          className="px-4 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500"
                        >
                          TY {year}
                        </th>
                      ))}
                      <th className="px-4 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                        Change
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => {
                      const latest = item.values[years[years.length - 1]];
                      const previous = item.values[years[years.length - 2]];
                      const delta = latest && previous ? latest - previous : null;
                      return (
                        <tr key={item.key} className="border-b border-border/60 last:border-0">
                          <td className="px-4 py-2.5">
                            <p className="text-[12.5px] font-medium text-ink">{item.label}</p>
                            <p className="text-[10.5px] text-muted-foreground">{item.category}</p>
                          </td>
                          {years.map((year) => (
                            <td key={year} className="num px-4 py-2.5 text-right text-[12px] text-slate-600">
                              {item.values[year] !== undefined && item.values[year] !== null ? (
                                <>
                                  {pkr(item.values[year])}
                                  {item.sources[year] && (
                                    <span
                                      className="mt-0.5 block max-w-[220px] truncate text-[9.5px] text-slate-400"
                                      title={`Source: ${item.sources[year]}`}
                                    >
                                      Source: {item.sources[year]}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )}
                            </td>
                          ))}
                          <td className="px-4 py-2.5 text-right">
                            {delta === null ? (
                              <span className="text-[11px] text-slate-300">-</span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-0.5 text-[11.5px] font-medium ${
                                  delta > 0
                                    ? "text-emerald-600"
                                    : delta < 0
                                      ? "text-rose-600"
                                      : "text-slate-500"
                                }`}
                              >
                                {delta > 0 ? (
                                  <ArrowUpRight className="h-3 w-3" />
                                ) : delta < 0 ? (
                                  <ArrowDownRight className="h-3 w-3" />
                                ) : null}
                                {pkr(Math.abs(delta))}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </SectionCard>

            <SectionCard
              title="Questions to confirm before reuse"
              subtitle="Generated from year-on-year differences. Verify that last year's position is still accurate."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={copyQuestions}
                  className="h-8 gap-1 text-[11.5px]"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy questions"}
                </Button>
              }
            >
              <ul className="space-y-2">
                {questions.map((question) => (
                  <li
                    key={question}
                    className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[12px] text-slate-700"
                  >
                    <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {question}
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>

          <div className="space-y-4">
            <SectionCard title="Client snapshot" subtitle="Confirmed details available for reuse">
              <div className="space-y-2.5 text-[12px]">
                {[
                  ["Client", client?.name],
                  ["NTN", client?.ntn],
                  ["City", client?.city],
                  ["Tax years on file", years.join(", ")],
                  ["Last confirmed year", years[years.length - 1]],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-3 border-b border-border/60 pb-2 last:border-0"
                  >
                    <span className="text-slate-500">{label}</span>
                    <span className="text-right font-medium text-ink">{value || "-"}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
                Historical figures are shown for reference. Each one must be re-confirmed with the client
                before it is used in a new filing.
              </p>
            </SectionCard>

            <SectionCard title="Cases by year" bodyClassName="p-0">
              <ul className="divide-y divide-border">
                {priorCases.map((item) => (
                  <li key={item.id} className="px-4 py-2.5">
                    <p className="truncate text-[12px] font-medium text-ink">{item.service_type}</p>
                    <p className="text-[10.5px] text-muted-foreground">
                      TY {item.tax_year} · {item.status} · {item.case_id}
                    </p>
                  </li>
                ))}
                {!priorCases.length && (
                  <li className="px-4 py-5 text-center text-[12px] text-muted-foreground">No cases.</li>
                )}
              </ul>
            </SectionCard>

            <SectionCard title="Previously uploaded documents" bodyClassName="p-0">
              <ul className="divide-y divide-border">
                {priorDocuments.map((doc) => (
                  <li key={doc.id} className="flex items-center gap-2 px-4 py-2.5">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] text-ink">{doc.name}</p>
                      <p className="text-[10.5px] text-muted-foreground">{fmtDate(doc.created_date)}</p>
                    </div>
                  </li>
                ))}
                {!priorDocuments.length && (
                  <li className="px-4 py-5 text-center text-[12px] text-muted-foreground">No documents.</li>
                )}
              </ul>
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  );
}
