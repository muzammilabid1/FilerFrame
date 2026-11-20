import { fmtDate, isOverdue, pkr } from "@/lib/format";
export function buildReport({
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
}) {
  const subtitle = [
    activeClient?.name || "All clients",
    activeCase ? `${activeCase.case_id} · ${activeCase.service_type}` : null,
    `prepared ${fmtDate(new Date().toISOString())}`,
  ]
    .filter(Boolean)
    .join(" · ");

  if (type === "client-summary" && activeClient) {
    const clientCases = cases.filter((item) => item.client_id === activeClient.id);
    const clientDocs = requests.filter((item) => item.client_id === activeClient.id);
    return {
      title: "Client summary",
      subtitle,
      sections: [
        {
          heading: "Client particulars",
          lines: [
            ["Name", activeClient.name],
            ["Type", activeClient.client_type],
            ["NTN", activeClient.ntn || "—"],
            ["City", activeClient.city || "—"],
            ["Client since", fmtDate(activeClient.date_added)],
            ["Total cases", String(clientCases.length)],
            ["Open cases", String(clientCases.filter((item) => item.status !== "Completed").length)],
            ["Document requests", String(clientDocs.length)],
          ],
        },
        {
          heading: "Cases",
          table: {
            headers: ["Case", "Service", "Tax year", "Status", "Due"],
            rows: clientCases.map((item) => [
              item.case_id,
              item.service_type,
              item.tax_year,
              item.status,
              fmtDate(item.due_date),
            ]),
          },
        },
      ],
    };
  }

  if (type === "case-progress") {
    const relevant = activeCase ? [activeCase] : cases.slice(0, 12);
    return {
      title: "Case progress report",
      subtitle,
      sections: [
        {
          heading: activeCase ? "Case detail" : "All cases",
          ...(activeCase
            ? {
                lines: [
                  ["Case", `${activeCase.case_id} — ${activeCase.title}`],
                  ["Client", activeCase.client_name],
                  ["Service", activeCase.service_type],
                  ["Tax year", activeCase.tax_year],
                  ["Status", activeCase.status],
                  ["Progress", `${activeCase.progress || 0}%`],
                  ["Due", fmtDate(activeCase.due_date)],
                ],
              }
            : {}),
        },
        {
          heading: "Checklist position",
          table: {
            headers: ["Requirement", "Type", "Required", "Status"],
            rows: (activeCase?.checklist || []).map((item) => [
              item.label,
              item.kind,
              item.required ? "Yes" : "No",
              item.status,
            ]),
          },
        },
        {
          heading: "Case register",
          table: {
            headers: ["Case", "Client", "Status", "Progress", "Due"],
            rows: relevant.map((item) => [
              item.case_id,
              item.client_name,
              item.status,
              `${item.progress || 0}%`,
              fmtDate(item.due_date),
            ]),
          },
        },
      ],
    };
  }

  if (type === "pending-documents") {
    const rows = requests.flatMap((request) =>
      (request.items || [])
        .filter((item) => item.status !== "Received")
        .map((item) => [
          request.client_name,
          request.case_title || "—",
          item.label,
          item.status,
          fmtDate(request.due_date),
        ]),
    );
    return {
      title: "Pending documents report",
      subtitle,
      sections: [
        {
          heading: "Outstanding items across the practice",
          table: { headers: ["Client", "Case", "Item", "Status", "Reply due"], rows },
        },
      ],
    };
  }

  if (type === "task-assignment") {
    return {
      title: "Task overview",
      subtitle,
      sections: [
        {
          heading: "Tasks",
          table: {
            headers: ["Task", "Client", "Priority", "Due", "Status"],
            rows: tasks.map((task) => [
              task.title,
              task.client_name || "—",
              task.priority,
              fmtDate(task.due_date),
              isOverdue(task.due_date, task.status) ? "Overdue" : task.status,
            ]),
          },
        },
      ],
    };
  }

  if (type === "tax-summary" && activeClient) {
    const records = financials.filter((record) => record.client_id === activeClient.id);
    return {
      title: "Tax information summary",
      subtitle,
      sections: [
        {
          heading: "Declared information by year",
          table: {
            headers: ["Tax year", "Category", "Item", "Amount", "Confirmed"],
            rows: records.map((record) => [
              record.tax_year,
              record.category,
              record.label,
              pkr(record.amount),
              record.confirmed ? "Yes" : "No",
            ]),
          },
        },
        {
          heading: "Client particulars",
          lines: [
            ["Client", activeClient.name],
            ["NTN", activeClient.ntn || "—"],
            [
              "Years on file",
              Array.from(new Set(records.map((record) => record.tax_year))).join(", ") || "—",
            ],
          ],
        },
      ],
    };
  }

  if (type === "wealth-worksheet") {
    const record = reconciliations.find((item) => item.client_id === activeClient?.id) || reconciliations[0];
    if (!record) {
      return {
        title: "Wealth reconciliation worksheet",
        subtitle,
        sections: [
          {
            heading: "No worksheet saved",
            lines: [["Status", "Create a worksheet in the wealth reconciliation module"]],
          },
        ],
      };
    }
    const openingNet = record.opening_assets - record.opening_liabilities;
    const closingNet = record.closing_assets - record.closing_liabilities;
    const change = closingNet - openingNet;
    const adjustments = (record.adjustments || []).reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const explained = record.reported_income + adjustments - record.personal_expenses;
    return {
      title: "Wealth reconciliation worksheet",
      subtitle: `${record.client_name} · Tax year ${record.tax_year}`,
      sections: [
        {
          heading: "Net wealth position",
          lines: [
            ["Opening assets", pkr(record.opening_assets)],
            ["Opening liabilities", pkr(record.opening_liabilities)],
            ["Opening net wealth", pkr(openingNet)],
            ["Closing assets", pkr(record.closing_assets)],
            ["Closing liabilities", pkr(record.closing_liabilities)],
            ["Closing net wealth", pkr(closingNet)],
            ["Change in net wealth", pkr(change)],
            ["Reported income", pkr(record.reported_income)],
            ["Supported adjustments", pkr(adjustments)],
            ["Personal expenses", pkr(record.personal_expenses)],
            ["Explained amount", pkr(explained)],
            ["Unexplained difference", pkr(change - explained)],
          ],
        },
        {
          heading: "Adjustments and explanation",
          table: {
            headers: ["Adjustment", "Amount", "Evidence"],
            rows: (record.adjustments || []).map((item) => [item.label, pkr(item.amount), item.note || "—"]),
          },
        },
        { heading: "Explanation", lines: [["Recorded explanation", record.explanation || "None recorded"]] },
      ],
    };
  }

  if (type === "notice-summary") {
    return {
      title: "FBR notice summary",
      subtitle,
      sections: [
        {
          heading: "Open and closed notices",
          table: {
            headers: ["Client", "Notice", "Reference", "Tax year", "Due", "Status"],
            rows: notices.map((notice) => [
              notice.client_name,
              notice.notice_type,
              notice.reference || "—",
              notice.tax_year,
              fmtDate(notice.response_deadline),
              notice.status,
            ]),
          },
        },
      ],
    };
  }

  if (type === "history-comparison" && activeClient) {
    const records = financials.filter((record) => record.client_id === activeClient.id);
    const years = Array.from(new Set(records.map((record) => record.tax_year))).sort();
    return {
      title: "Tax history comparison",
      subtitle,
      sections: [
        {
          heading: "Year on year",
          table: {
            headers: ["Item", ...years.map((year) => `TY ${year}`)],
            rows: Array.from(
              records
                .reduce((map, record) => {
                  const key = record.label;
                  if (!map.has(key)) map.set(key, { label: key, values: {} });
                  map.get(key).values[record.tax_year] = pkr(record.amount);
                  return map;
                }, new Map())
                .values(),
            ).map((item) => [item.label, ...years.map((year) => item.values[year] || "—")]),
          },
        },
      ],
    };
  }

  return {
    title: definition?.label || "Report",
    subtitle,
    sections: [
      { heading: "Not enough data", lines: [["Status", "Select a client or case for this report"]] },
    ],
  };
}
