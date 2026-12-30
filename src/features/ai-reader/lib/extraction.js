// Shared description of the document types this app can read, plus the review
// rules used by the AI Document Reader. Safe to import on the server: no browser
// APIs and no secrets live here.

export const DOCUMENT_TYPES = {
  "Salary Certificate": {
    required: ["Employee Name", "Employer Name", "Tax Year", "Gross Salary", "Tax Deducted"],
    optional: ["Employer NTN", "Designation", "Period Covered", "Other Allowances"],
  },
  "Bank Statement": {
    required: ["Bank Name", "Account Title", "Statement Period", "Closing Balance"],
    optional: ["Account Number", "Opening Balance", "Total Credits", "Total Debits"],
  },
  "Withholding Tax Certificate": {
    required: [
      "Taxpayer Name",
      "Deducting Organization",
      "Tax Period",
      "Amount Subject to Deduction",
      "Tax Deducted",
    ],
    optional: ["Certificate Type", "Certificate Number", "Tax Year"],
  },
  "Invoice / Receipt": {
    required: ["Issuer", "Invoice Date", "Invoice Number", "Amount"],
    optional: ["Buyer", "Sales Tax", "Description"],
  },
  "FBR Notice": {
    required: ["Notice Reference", "Issuing Authority", "Taxpayer", "Tax Year", "Notice Date"],
    optional: ["Notice Section", "Response Deadline", "Requested Information"],
  },
};

const GENERIC = {
  required: ["Document Type", "Taxpayer / Client"],
  optional: ["Date", "Amount", "Reference"],
};

export const SUPPORTED_TYPES = Object.keys(DOCUMENT_TYPES);
export const MAX_REVIEW_FIELDS = 100;

// The stored doc_type is a friendly label chosen by the lawyer, so match loosely.
export function specFor(docType = "") {
  const term = String(docType).toLowerCase();
  const key = Object.keys(DOCUMENT_TYPES).find((type) => {
    const lower = type.toLowerCase();
    return (
      term.includes(lower) || lower.includes(term) || (term.includes("invoice") && lower.includes("invoice"))
    );
  });
  return key ? DOCUMENT_TYPES[key] : GENERIC;
}

export const requiredLabelsFor = (docType) => specFor(docType).required;

const sameLabel = (a = "", b = "") => a.trim().toLowerCase() === b.trim().toLowerCase();

// A model rarely repeats the exact label we asked for ("Income Tax Deducted" for
// "Tax Deducted"). These aliases let a printed value land on its required row
// instead of being dropped as an unknown extra field.
const ALIASES = {
  "Employee Name": ["employee name", "name of employee", "name of the employee", "employee"],
  "Employer Name": ["employer name", "name of employer", "name of the employer", "employer", "company name"],
  "Tax Year": ["tax year", "tax period", "year of assessment", "assessment year", "tax year ty", "ty"],
  "Gross Salary": [
    "gross salary",
    "gross annual salary",
    "annual salary",
    "total salary",
    "salary",
    "gross income",
    "total earnings",
    "gross pay",
    "total emoluments",
  ],
  "Tax Deducted": [
    "tax deducted",
    "income tax deducted",
    "tax deducted at source",
    "tax withheld",
    "income tax withheld",
    "deducted tax",
    "withholding tax deducted",
    "tax deduction",
  ],
  "Bank Name": ["bank name", "bank", "issuing bank"],
  "Account Title": ["account title", "account holder", "account holder name", "account name"],
  "Statement Period": ["statement period", "statement date range", "period covered", "period"],
  "Opening Balance": ["opening balance", "balance at start", "balance b f"],
  "Closing Balance": ["closing balance", "balance at end", "balance c f"],
  "Taxpayer Name": ["taxpayer name", "name of taxpayer", "taxpayer", "deductee name", "name of deductee"],
  "Deducting Organization": [
    "deducting organization",
    "deducting organisation",
    "deductor",
    "deducting company",
    "withholding agent",
    "deductor name",
  ],
  "Tax Period": ["tax period", "deduction period", "period of deduction", "period"],
  "Amount Subject to Deduction": [
    "amount subject to deduction",
    "amount subject to tax",
    "taxable amount",
    "gross amount",
    "amount subject to withholding",
  ],
  Issuer: ["issuer", "seller", "vendor", "supplier", "issued by"],
  "Invoice Date": ["invoice date", "date of invoice", "date"],
  "Invoice Number": ["invoice number", "invoice no", "bill number", "invoice"],
  Amount: ["amount", "total amount", "invoice amount", "gross amount", "value"],
  "Sales Tax": ["sales tax", "tax amount", "sales tax amount", "gst", "gst amount"],
  "Notice Reference": ["notice reference", "reference number", "reference", "notice no", "notice number"],
  "Issuing Authority": ["issuing authority", "authority", "issued by", "office", "issuing office"],
  Taxpayer: ["taxpayer", "taxpayer name", "client name", "name of taxpayer"],
  "Notice Date": ["notice date", "date of notice", "issue date"],
  "Response Deadline": ["response deadline", "reply by", "response due", "deadline"],
  "Document Type": ["document type", "type of document", "document"],
  "Taxpayer / Client": ["taxpayer client", "taxpayer", "taxpayer name", "name of taxpayer", "client"],
  Date: ["date"],
  Reference: ["reference"],
};

const normalize = (value = "") =>
  String(value)
    .toLowerCase()
    .replace(/\b(pkr|rs|inr)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Map whatever label the model produced onto the required label it represents.
export function canonicalLabel(rawLabel = "", docType = "") {
  const spec = specFor(docType);
  const all = [...spec.required, ...(spec.optional || [])];
  const raw = normalize(rawLabel);
  if (!raw) return null;

  const exact = all.find((label) => normalize(label) === raw);
  if (exact) return exact;

  const byAlias = all.find((label) => (ALIASES[label] || []).some((alias) => normalize(alias) === raw));
  if (byAlias) return byAlias;

  // Loose containment so "Income Tax Deducted (PKR)" still resolves.
  return (
    all.find((label) =>
      (ALIASES[label] || []).some((alias) => {
        const normalized = normalize(alias);
        return normalized.length >= 8 && (raw.includes(normalized) || normalized.includes(raw));
      }),
    ) || null
  );
}

export const aliasHints = (docType) => {
  const spec = specFor(docType);
  return spec.required.map((label) => ({ label, aliases: ALIASES[label] || [] }));
};

export const DECIDED_STATUSES = ["Approved", "Corrected", "Rejected", "Not Applicable"];
export const isDecided = (field) => DECIDED_STATUSES.includes(field?.status);

// New extraction results may replace pending AI rows, but reviewed decisions
// and manually added rows stay with the document until the reviewer changes them.
export function preserveReviewedFields(nextFields = [], previousFields = []) {
  const preserved = (previousFields || []).filter((field) => isDecided(field) || field.origin === "manual");
  const byLabel = new Map(preserved.map((field) => [normalize(field.label), field]));
  const seen = new Set();
  const merged = (nextFields || []).map((field) => {
    const key = normalize(field.label);
    seen.add(key);
    return byLabel.get(key) || field;
  });
  preserved.forEach((field) => {
    const key = normalize(field.label);
    if (!seen.has(key)) merged.push(field);
  });
  if (merged.length <= MAX_REVIEW_FIELDS) return merged;
  const protectedRows = merged.filter((field) => byLabel.get(normalize(field.label)) === field);
  const newRows = merged.filter((field) => byLabel.get(normalize(field.label)) !== field);
  return [...protectedRows, ...newRows].slice(0, MAX_REVIEW_FIELDS);
}

// A document may only be accepted once every required field has a human decision.
export const undecidedRequired = (fields = []) =>
  fields.filter((field) => field.required && !isDecided(field));

export const canAccept = (fields = []) => fields.length > 0 && undecidedRequired(fields).length === 0;

export const reviewSummary = (fields = []) => ({
  total: fields.length,
  required: fields.filter((field) => field.required).length,
  approved: fields.filter((field) => field.status === "Approved").length,
  corrected: fields.filter((field) => field.status === "Corrected").length,
  rejected: fields.filter((field) => field.status === "Rejected").length,
  notApplicable: fields.filter((field) => field.status === "Not Applicable").length,
  pending: fields.filter((field) => !isDecided(field)).length,
  requiredPending: undecidedRequired(fields).length,
  // Required values the model could not find on the document, still undecided.
  missingRequired: fields.filter((field) => field.required && field.missing && !isDecided(field)).length,
});

// Turn whatever the extractor returned into review rows. Values stay on `value`
// forever; reviewer edits live in `corrected_value`.
const emptyRequiredRow = (label) => ({
  label,
  value: "",
  original_value: "",
  source_label: "",
  confidence: "Low",
  required: true,
  source_page: "",
  status: "Pending",
  corrected_value: "",
  reviewed_by: "",
  reviewed_at: "",
  missing: true,
});

const orderRows = (rows, required) => [
  ...required.map((label) => rows.find((row) => sameLabel(row.label, label))).filter(Boolean),
  ...rows.filter((row) => !required.some((label) => sameLabel(label, row.label))),
];

export function toReviewFields(rawFields, docType, { dynamic = false } = {}) {
  const spec = specFor(docType);
  const required = dynamic ? [] : spec.required;
  const found = new Map();

  (rawFields || []).forEach((field) => {
    if (!field || typeof field.label !== "string" || !field.label.trim()) return;
    const label = dynamic ? field.label.trim() : canonicalLabel(field.label, docType) || field.label.trim();
    const value = String(field.value ?? "").trim();
    const row = {
      label,
      value,
      original_value: value,
      source_label: field.label.trim() === label ? "" : field.label.trim(),
      confidence: ["High", "Medium", "Low"].includes(field.confidence) ? field.confidence : "Low",
      // In dynamic mode, "required" means the lawyer must review each value;
      // it does not claim that the value is legally mandatory.
      required: dynamic || required.some((item) => sameLabel(item, label)) || field.required === true,
      source_page: String(field.source_page || "").trim(),
      status: "Pending",
      corrected_value: "",
      reviewed_by: "",
      reviewed_at: "",
      missing: !value,
    };
    const existing = found.get(label);
    // When the model repeats a label, keep the row that actually carries a value.
    if (!existing || (existing.missing && value)) found.set(label, row);
  });

  // A required field the model did not return stays on screen as an unresolved
  // row, so a missing Tax Year or Tax Deducted can never disappear silently.
  required.forEach((label) => {
    if (![...found.keys()].some((key) => sameLabel(key, label))) found.set(label, emptyRequiredRow(label));
  });

  const rows = orderRows([...found.values()], required).slice(0, MAX_REVIEW_FIELDS);
  return rows.map((row) => ({ ...row, missing: !(row.corrected_value || row.value) }));
}

// Re-open a stored document without losing earlier review decisions.
export function hydrateFields(storedFields, docType, { dynamic = false } = {}) {
  const required = dynamic ? [] : requiredLabelsFor(docType);
  const rows = (storedFields || []).map((field) => {
    const value = field.value ?? field.original_value ?? "";
    return {
      ...field,
      value,
      original_value: field.original_value ?? value,
      corrected_value: field.corrected_value || "",
      required: field.required === true || required.some((label) => sameLabel(label, field.label)),
      status: field.status || "Pending",
      source_page: field.source_page || "",
    };
  });
  const complete = [...rows];
  required.forEach((label) => {
    if (!complete.some((row) => sameLabel(row.label, label))) complete.push(emptyRequiredRow(label));
  });
  return orderRows(complete, required).map((row) => ({
    ...row,
    missing: !(row.corrected_value || row.value),
  }));
}

export const finalValue = (field) => (field.status === "Corrected" ? field.corrected_value : field.value);

// Used only when a document record has no uploaded file. Clearly labelled in the UI.
