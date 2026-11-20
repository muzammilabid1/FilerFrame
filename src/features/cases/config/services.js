export const SERVICE_TYPES = [
  "Income Tax Return Preparation",
  "Wealth Statement Preparation",
  "Wealth Statement Reconciliation",
  "NTN Registration Assistance",
  "FBR Notice Response",
  "Sales Tax Compliance",
  "Tax Advisory",
  "Corporate Tax Matters",
  "Custom Tax Service",
];

const TEMPLATES = {
  "Income Tax Return Preparation": {
    questions: [
      "Are you salaried or self-employed for this tax year?",
      "Do you receive rental income from any property?",
      "Do you operate a business or professional practice?",
      "Have you purchased or sold any property during the year?",
      "List every bank account held during the year.",
      "Was income tax deducted at source (salary, bank profit, dividends)?",
    ],
    documents: [
      "Salary certificate from employer",
      "Bank statements for all accounts (full tax year)",
      "Tax deduction / withholding certificates",
      "Business income records (if applicable)",
      "Previous year's return and wealth statement",
      "Asset and liability details as at 30 June",
    ],
  },
  "Wealth Statement Preparation": {
    questions: [
      "List all assets held on 30 June with approximate values.",
      "List all liabilities outstanding on 30 June.",
      "Any gifts received or given during the year?",
      "Any foreign assets or accounts?",
    ],
    documents: [
      "Asset register (property, vehicles, investments)",
      "Bank and investment account statements",
      "Loan and liability statements",
      "Property purchase / sale documents",
      "Previous year's wealth statement",
    ],
  },
  "Wealth Statement Reconciliation": {
    questions: [
      "Has net wealth increased more than the declared income?",
      "Any inherited assets or gifts to explain the change?",
      "Any personal drawings not yet quantified?",
    ],
    documents: [
      "Opening and closing asset schedules",
      "Income and expense summary",
      "Evidence for gifts, inheritance or loans",
      "Bank statements supporting movements",
    ],
  },
  "NTN Registration Assistance": {
    questions: [
      "Is registration for an individual or a business?",
      "Do you already hold an NTN or STRN?",
      "What is the nature of your business or profession?",
    ],
    documents: [
      "CNIC copy",
      "Business registration / incorporation documents",
      "Utility bill or address proof",
      "Bank account maintenance certificate",
    ],
  },
  "FBR Notice Response": {
    questions: [
      "What is the notice reference and response deadline?",
      "Which tax year and section does the notice relate to?",
      "Which documents support your explanation?",
    ],
    documents: [
      "Copy of the FBR notice",
      "Return and wealth statement for the year",
      "Supporting evidence for the explanation",
      "Previous correspondence with the department",
    ],
  },
  "Sales Tax Compliance": {
    questions: [
      "Are you registered for sales tax?",
      "What is the monthly turnover range?",
      "Do you have input tax invoices to claim?",
    ],
    documents: [
      "Sales tax registration certificate",
      "Monthly sales tax returns",
      "Purchase invoices and input tax records",
      "Bank statements for the period",
    ],
  },
  "Corporate Tax Matters": {
    questions: [
      "What is the company's year end?",
      "Are audited financial statements available?",
      "Any inter-company or director loans?",
    ],
    documents: [
      "Audited financial statements",
      "Tax computation and fixed asset register",
      "Trial balance and general ledger",
      "SECP filings for the year",
    ],
  },
  "Tax Advisory": {
    questions: ["What is the specific transaction or question?", "What is the expected timeline?"],
    documents: ["Relevant agreements or correspondence", "Current tax profile summary"],
  },
  "Custom Tax Service": {
    questions: ["Describe the requirement and expected outcome."],
    documents: ["Any documents relevant to this service"],
  },
};

export const serviceTemplate = (serviceType) => TEMPLATES[serviceType] || TEMPLATES["Custom Tax Service"];
