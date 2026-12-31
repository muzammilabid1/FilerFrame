import { capitalizeInitial, fmtDate, formatLinkedTitle, isOverdue, pkr } from "@/lib/format";
import { financialReviewForClient } from "@/lib/financial-review";
export function buildReport({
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
}) {
  const subtitle = [
    activeClient ? capitalizeInitial(activeClient.name) : "All clients",
    activeCase ? `${activeCase.case_id} · ${activeCase.service_type}` : null,
    `prepared ${fmtDate(new Date().toISOString())}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const selectedScopeSubtitle = [
    activeClient ? capitalizeInitial(activeClient.name) : "All clients",
    caseId && activeCase ? `${activeCase.case_id} · ${activeCase.service_type}` : null,
    `prepared ${fmtDate(new Date().toISOString())}`,
  ]
    .filter(Boolean)
    .join(" · ");

  if (type === "accepted-extraction") {
    if (
      !activeDocument ||
      activeDocument.status !== "Accepted" ||
      activeDocument.extraction_status !== "Approved"
    ) {
      return {
        title: "Accepted document extraction workpaper",
        subtitle,
        sections: [{ heading: "Selection", lines: [["Status", "Choose an accepted extraction document"]] }],
      };
    }

    const fields = Array.isArray(activeDocument.extracted_fields) ? activeDocument.extracted_fields : [];
    const finalValue = (field) => (field.status === "Corrected" ? field.corrected_value : field.value);
    const acceptedFields = fields.filter((field) => ["Approved", "Corrected"].includes(field.status));
    const acceptedRows = acceptedFields.map((field) => [
      field.label,
      finalValue(field),
      field.status,
      field.source_page || "-",
      field.source_label || (field.origin === "manual" ? "Manually added" : "-"),
    ]);
    const auditRows = fields.map((field) => [
      field.label,
      field.original_value ?? field.value ?? "",
      finalValue(field) ?? "",
      field.status || "Pending",
      field.required ? "Yes" : "No",
      field.origin === "manual" ? "Reviewer-added" : "AI-extracted",
      field.source_page || "-",
      field.confidence || "-",
      capitalizeInitial(field.reviewed_by) || "-",
      field.reviewed_at ? fmtDate(field.reviewed_at) : "-",
    ]);
    const linkedCase = cases.find((item) => item.id === activeDocument.case_id);
    const metadata = [
      ["Client", capitalizeInitial(activeDocument.client_name || activeClient?.name) || "-"],
      ["Case", linkedCase ? `${linkedCase.case_id} · ${linkedCase.service_type}` : "No linked case"],
      ["Document", activeDocument.name],
      ["Accepted by", capitalizeInitial(activeDocument.accepted_by) || "-"],
      ["Accepted on", activeDocument.accepted_at ? fmtDate(activeDocument.accepted_at) : "-"],
    ];
    const safeName = String(activeDocument.name || "document")
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-z0-9._-]+/gi, "-")
      .replace(/^-+|-+$/g, "");
    const auditHeaders = [
      "Field",
      "Original value",
      "Final value",
      "Decision",
      "Required",
      "Added by",
      "Source page",
      "Confidence",
      "Reviewer",
      "Reviewed at",
    ];

    return {
      title: "Accepted document extraction workpaper",
      subtitle: `${capitalizeInitial(activeDocument.client_name || activeClient?.name) || "Client"} · ${activeDocument.name} · accepted ${activeDocument.accepted_at ? fmtDate(activeDocument.accepted_at) : "date unavailable"}`,
      fileName: `${safeName || "document"}-extraction-workpaper`,
      sections: [
        { heading: "Source and acceptance", lines: metadata },
        {
          heading: "Approved and corrected values",
          table: {
            headers: ["Field", "Accepted value", "Decision", "Source page", "Source label"],
            rows: acceptedRows,
          },
        },
        { heading: "Review audit trail", table: { headers: auditHeaders, rows: auditRows } },
      ],
      workbookSheets: [
        {
          name: "Accepted values",
          rows: [
            ["Accepted document extraction workpaper"],
            ...metadata,
            [],
            ["Field", "Accepted value", "Decision", "Source page", "Source label"],
            ...acceptedRows,
          ],
        },
        { name: "Review audit", rows: [auditHeaders, ...auditRows] },
      ],
    };
  }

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
            ["Name", capitalizeInitial(activeClient.name)],
            ["Type", activeClient.client_type],
            ["NTN", activeClient.ntn || "-"],
            ["City", activeClient.city || "-"],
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
    const relevant = activeCase
      ? [activeCase]
      : activeClient
        ? cases.filter((item) => item.client_id === activeClient.id).slice(0, 12)
        : cases.slice(0, 12);
    return {
      title: "Case progress report",
      subtitle,
      sections: [
        {
          heading: activeCase
            ? "Case detail"
            : activeClient
              ? `Cases for ${capitalizeInitial(activeClient.name)}`
              : "All cases",
          ...(activeCase
            ? {
                lines: [
                  ["Case", `${activeCase.case_id}: ${formatLinkedTitle(activeCase.title, activeCase.client_name)}`],
                  ["Client", capitalizeInitial(activeCase.client_name)],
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
              capitalizeInitial(item.client_name),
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
    const relevantRequests = requests.filter(
      (request) =>
        (!activeClient || request.client_id === activeClient.id) &&
        (!caseId || request.case_id === caseId),
    );
    const rows = relevantRequests.flatMap((request) =>
      (request.items || [])
        .filter((item) => item.status !== "Received")
        .map((item) => [
          capitalizeInitial(request.client_name),
          formatLinkedTitle(request.case_title, request.client_name) || "-",
          item.label,
          item.status,
          fmtDate(request.due_date),
        ]),
    );
    return {
      title: "Pending documents report",
      subtitle: [
        activeClient ? capitalizeInitial(activeClient.name) : "All clients",
        caseId && activeCase ? `${activeCase.case_id} · ${activeCase.service_type}` : null,
        `prepared ${fmtDate(new Date().toISOString())}`,
      ]
        .filter(Boolean)
        .join(" · "),
      sections: [
        {
          heading: activeClient
            ? `Outstanding items for ${capitalizeInitial(activeClient.name)}`
            : "Outstanding items across the practice",
          table: { headers: ["Client", "Case", "Item", "Status", "Reply due"], rows },
        },
      ],
    };
  }

  if (type === "task-assignment") {
    const relevantTasks = tasks.filter(
      (task) =>
        (!activeClient || task.client_id === activeClient.id) &&
        (!caseId || task.case_id === caseId),
    );
    return {
      title: "Task overview",
      subtitle: selectedScopeSubtitle,
      sections: [
        {
          heading: activeClient
            ? `Tasks for ${capitalizeInitial(activeClient.name)}`
            : "Tasks across the practice",
          table: {
            headers: ["Task", "Client", "Priority", "Due", "Status"],
            rows: relevantTasks.map((task) => [
              task.title,
              capitalizeInitial(task.client_name) || "-",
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
    const { confirmedRecords: records, unconfirmedCount } = financialReviewForClient(
      financials,
      activeClient.id,
    );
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
            ["Client", capitalizeInitial(activeClient.name)],
            ["NTN", activeClient.ntn || "-"],
            [
              "Years on file",
              Array.from(new Set(records.map((record) => record.tax_year))).join(", ") || "-",
            ],
          ],
        },
        ...(unconfirmedCount
          ? [
              {
                heading: "Review note",
                lines: [["Unconfirmed records excluded", String(unconfirmedCount)]],
              },
            ]
          : []),
      ],
    };
  }

  if (type === "wealth-worksheet") {
    const record = reconciliations.find(
      (item) =>
        item.client_id === activeClient?.id &&
        (!caseId || item.case_id === caseId),
    );
    if (!record) {
      return {
        title: "Wealth reconciliation worksheet",
        subtitle: selectedScopeSubtitle,
        sections: [
          {
            heading: "No worksheet for this selection",
            lines: [
              [
                "Status",
                "No saved wealth reconciliation worksheet matches the selected client and case.",
              ],
            ],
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
      subtitle: `${capitalizeInitial(record.client_name)} · Tax year ${record.tax_year}`,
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
            rows: (record.adjustments || []).map((item) => [item.label, pkr(item.amount), item.note || "-"]),
          },
        },
        { heading: "Explanation", lines: [["Recorded explanation", record.explanation || "None recorded"]] },
      ],
    };
  }

  if (type === "notice-summary") {
    const relevantNotices = notices.filter(
      (notice) =>
        (!activeClient || notice.client_id === activeClient.id) &&
        (!caseId || notice.case_id === caseId),
    );
    return {
      title: "FBR notice summary",
      subtitle: selectedScopeSubtitle,
      sections: [
        {
          heading: activeClient
            ? `Notices for ${capitalizeInitial(activeClient.name)}`
            : "Open and closed notices across the practice",
          table: {
            headers: ["Client", "Notice", "Reference", "Tax year", "Due", "Status"],
            rows: relevantNotices.map((notice) => [
              capitalizeInitial(notice.client_name),
              notice.notice_type,
              notice.reference || "-",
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
    const { confirmedRecords: records } = financialReviewForClient(financials, activeClient.id);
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
            ).map((item) => [item.label, ...years.map((year) => item.values[year] || "-")]),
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
