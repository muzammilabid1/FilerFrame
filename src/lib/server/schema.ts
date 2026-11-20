// Drizzle schema converted from the prior PostgreSQL model; keep existing table and column names stable.
import { randomUUID } from "node:crypto";
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const userTable = pgTable(
  "User",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    email: text("email").notNull(),
    name: text("name"),
    password_hash: text("password_hash").notNull(),
    role: text("role").notNull().default("user"),
    email_verified: timestamp("email_verified", { precision: 3, withTimezone: false, mode: "date" }),
    session_version: integer("session_version").notNull().default(0),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [uniqueIndex("User_email_key").on(table.email)],
);

export const passwordResetTokenTable = pgTable(
  "PasswordResetToken",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    user_id: text("user_id")
      .notNull()
      .references(() => userTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    token_hash: text("token_hash").notNull(),
    expires_at: timestamp("expires_at", { precision: 3, withTimezone: false, mode: "date" }).notNull(),
    used_at: timestamp("used_at", { precision: 3, withTimezone: false, mode: "date" }),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("PasswordResetToken_user_id_idx").on(table.user_id),
    index("PasswordResetToken_expires_at_idx").on(table.expires_at),
    uniqueIndex("PasswordResetToken_token_hash_key").on(table.token_hash),
  ],
);

export const workspaceTable = pgTable(
  "Workspace",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    name: text("name").notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [],
);

export const emailVerificationCodeTable = pgTable(
  "EmailVerificationCode",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    user_id: text("user_id")
      .notNull()
      .references(() => userTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    code_hash: text("code_hash").notNull(),
    expires_at: timestamp("expires_at", { precision: 3, withTimezone: false, mode: "date" }).notNull(),
    used_at: timestamp("used_at", { precision: 3, withTimezone: false, mode: "date" }),
    attempts: integer("attempts").notNull().default(0),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("EmailVerificationCode_user_id_idx").on(table.user_id),
    index("EmailVerificationCode_expires_at_idx").on(table.expires_at),
  ],
);

export const workspaceMemberTable = pgTable(
  "WorkspaceMember",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    user_id: text("user_id")
      .notNull()
      .references(() => userTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    role: text("role").notNull().default("member"),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("WorkspaceMember_workspace_id_idx").on(table.workspace_id),
    uniqueIndex("WorkspaceMember_user_id_workspace_id_key").on(table.user_id, table.workspace_id),
  ],
);

export const storedFileTable = pgTable(
  "StoredFile",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    object_key: text("object_key").notNull(),
    file_name: text("file_name").notNull(),
    content_type: text("content_type").notNull(),
    size: integer("size").notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("StoredFile_workspace_id_idx").on(table.workspace_id),
    uniqueIndex("StoredFile_object_key_key").on(table.object_key),
  ],
);

export const demoClientTable = pgTable(
  "DemoClient",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text("name").notNull(),
    demo_mode: text("demo_mode").default("firm"),
    client_type: text("client_type").notNull().default("Individual"),
    profession: text("profession"),
    city: text("city"),
    address: text("address"),
    phone: text("phone"),
    whatsapp: text("whatsapp"),
    email: text("email"),
    ntn: text("ntn"),
    cnic: text("cnic"),
    assigned_to: text("assigned_to"),
    status: text("status").default("Active"),
    notes: text("notes"),
    tags: jsonb("tags"),
    date_added: date("date_added", { mode: "date" }),
  },
  (table) => [
    index("DemoClient_workspace_id_idx").on(table.workspace_id),
    index("DemoClient_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const demoProfessionalTable = pgTable(
  "DemoProfessional",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text("name").notNull(),
    demo_mode: text("demo_mode").default("firm"),
    role: text("role").notNull(),
    email: text("email"),
    initials: text("initials"),
    focus: text("focus"),
    status: text("status").default("Active"),
  },
  (table) => [
    index("DemoProfessional_workspace_id_idx").on(table.workspace_id),
    index("DemoProfessional_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const financialRecordTable = pgTable(
  "FinancialRecord",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    demo_mode: text("demo_mode").default("firm"),
    client_id: text("client_id")
      .notNull()
      .references(() => demoClientTable.id, { onDelete: "restrict", onUpdate: "cascade" }),
    client_name: text("client_name"),
    tax_year: text("tax_year").notNull(),
    category: text("category"),
    label: text("label").notNull(),
    amount: doublePrecision("amount").default(0),
    detail: text("detail"),
    confirmed: boolean("confirmed").default(true),
    source: text("source"),
  },
  (table) => [
    index("FinancialRecord_client_id_idx").on(table.client_id),
    index("FinancialRecord_workspace_id_idx").on(table.workspace_id),
    index("FinancialRecord_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const firmSettingsTable = pgTable(
  "FirmSettings",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    demo_mode: text("demo_mode").default("firm"),
    firm_name: text("firm_name").notNull(),
    tagline: text("tagline"),
    address: text("address"),
    city: text("city"),
    ntn: text("ntn"),
    email: text("email"),
    phone: text("phone"),
    default_tax_year: text("default_tax_year"),
    disclaimer: text("disclaimer"),
  },
  (table) => [
    index("FirmSettings_workspace_id_idx").on(table.workspace_id),
    index("FirmSettings_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const taxCaseTable = pgTable(
  "TaxCase",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    case_id: text("case_id"),
    demo_mode: text("demo_mode").default("firm"),
    client_id: text("client_id")
      .notNull()
      .references(() => demoClientTable.id, { onDelete: "restrict", onUpdate: "cascade" }),
    client_name: text("client_name"),
    title: text("title").notNull(),
    service_type: text("service_type").notNull(),
    tax_year: text("tax_year"),
    assigned_to: text("assigned_to"),
    priority: text("priority").default("Medium"),
    start_date: date("start_date", { mode: "date" }),
    due_date: date("due_date", { mode: "date" }),
    status: text("status").notNull(),
    description: text("description"),
    notes: text("notes"),
    progress: doublePrecision("progress").default(0),
    checklist: jsonb("checklist"),
  },
  (table) => [
    index("TaxCase_client_id_idx").on(table.client_id),
    index("TaxCase_workspace_id_idx").on(table.workspace_id),
    index("TaxCase_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const activityLogTable = pgTable(
  "ActivityLog",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    demo_mode: text("demo_mode").default("firm"),
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    detail: text("detail"),
    entity_type: text("entity_type"),
    entity_id: text("entity_id"),
    client_id: text("client_id").references(() => demoClientTable.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    client_name: text("client_name"),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    occurred_at: timestamp("occurred_at", { precision: 3, withTimezone: false, mode: "date" }),
  },
  (table) => [
    index("ActivityLog_client_id_idx").on(table.client_id),
    index("ActivityLog_case_id_idx").on(table.case_id),
    index("ActivityLog_workspace_id_idx").on(table.workspace_id),
    index("ActivityLog_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const communicationLogTable = pgTable(
  "CommunicationLog",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    demo_mode: text("demo_mode").default("firm"),
    client_id: text("client_id")
      .notNull()
      .references(() => demoClientTable.id, { onDelete: "restrict", onUpdate: "cascade" }),
    client_name: text("client_name"),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    channel: text("channel").default("WhatsApp"),
    message_type: text("message_type"),
    language: text("language").default("English"),
    message: text("message").notNull(),
    logged_by: text("logged_by"),
    status: text("status").default("Drafted"),
    follow_up: boolean("follow_up").default(false),
  },
  (table) => [
    index("CommunicationLog_client_id_idx").on(table.client_id),
    index("CommunicationLog_case_id_idx").on(table.case_id),
    index("CommunicationLog_workspace_id_idx").on(table.workspace_id),
    index("CommunicationLog_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const deadlineTable = pgTable(
  "Deadline",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    title: text("title").notNull(),
    demo_mode: text("demo_mode").default("firm"),
    category: text("category").notNull(),
    date: date("date", { mode: "date" }).notNull(),
    client_id: text("client_id").references(() => demoClientTable.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    client_name: text("client_name"),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    case_title: text("case_title"),
    assigned_to: text("assigned_to"),
    kind: text("kind").default("Client specific"),
    notes: text("notes"),
    reminder: boolean("reminder").default(true),
  },
  (table) => [
    index("Deadline_client_id_idx").on(table.client_id),
    index("Deadline_case_id_idx").on(table.case_id),
    index("Deadline_workspace_id_idx").on(table.workspace_id),
    index("Deadline_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const docRequestTable = pgTable(
  "DocRequest",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    title: text("title").notNull(),
    demo_mode: text("demo_mode").default("firm"),
    client_id: text("client_id")
      .notNull()
      .references(() => demoClientTable.id, { onDelete: "restrict", onUpdate: "cascade" }),
    client_name: text("client_name"),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    case_title: text("case_title"),
    message: text("message"),
    requested_date: date("requested_date", { mode: "date" }),
    due_date: date("due_date", { mode: "date" }),
    submitted_date: text("submitted_date"),
    status: text("status").default("Sent"),
    items: jsonb("items"),
    questions: jsonb("questions"),
  },
  (table) => [
    index("DocRequest_client_id_idx").on(table.client_id),
    index("DocRequest_case_id_idx").on(table.case_id),
    index("DocRequest_workspace_id_idx").on(table.workspace_id),
    index("DocRequest_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const clientLinkTable = pgTable(
  "ClientLink",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    demo_mode: text("demo_mode").default("firm"),
    request_id: text("request_id")
      .notNull()
      .references(() => docRequestTable.id, { onDelete: "restrict", onUpdate: "cascade" }),
    client_id: text("client_id").references(() => demoClientTable.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    token_hash: text("token_hash").notNull(),
    expires_at: timestamp("expires_at", { precision: 3, withTimezone: false, mode: "date" }).notNull(),
    revoked: boolean("revoked").default(false),
    revoked_at: timestamp("revoked_at", { precision: 3, withTimezone: false, mode: "date" }),
    issue_count: doublePrecision("issue_count").default(1),
    access_count: doublePrecision("access_count").default(0),
    last_used_at: timestamp("last_used_at", { precision: 3, withTimezone: false, mode: "date" }),
    label: text("label"),
  },
  (table) => [
    index("ClientLink_client_id_idx").on(table.client_id),
    index("ClientLink_case_id_idx").on(table.case_id),
    index("ClientLink_request_id_idx").on(table.request_id),
    index("ClientLink_workspace_id_idx").on(table.workspace_id),
    index("ClientLink_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
    uniqueIndex("ClientLink_token_hash_key").on(table.token_hash),
  ],
);

export const portalVerificationCodeTable = pgTable(
  "PortalVerificationCode",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    link_id: text("link_id")
      .notNull()
      .references(() => clientLinkTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    code_hash: text("code_hash").notNull(),
    expires_at: timestamp("expires_at", { precision: 3, withTimezone: false, mode: "date" }).notNull(),
    used_at: timestamp("used_at", { precision: 3, withTimezone: false, mode: "date" }),
    attempts: integer("attempts").notNull().default(0),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("PortalVerificationCode_link_id_idx").on(table.link_id),
    index("PortalVerificationCode_expires_at_idx").on(table.expires_at),
  ],
);

export const documentTable = pgTable(
  "Document",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text("name").notNull(),
    filename: text("filename"),
    demo_mode: text("demo_mode").default("firm"),
    client_id: text("client_id")
      .notNull()
      .references(() => demoClientTable.id, { onDelete: "restrict", onUpdate: "cascade" }),
    client_name: text("client_name"),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    request_id: text("request_id").references(() => docRequestTable.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    checklist_label: text("checklist_label"),
    doc_type: text("doc_type"),
    category: text("category"),
    status: text("status").default("Received"),
    uploaded_by: text("uploaded_by"),
    file_uri: text("file_uri").references(() => storedFileTable.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    uploaded_at: timestamp("uploaded_at", { precision: 3, withTimezone: false, mode: "date" }),
    notes: text("notes"),
    source_uploaded: boolean("source_uploaded").default(false),
    extraction_status: text("extraction_status").default("Not analyzed"),
    extraction_method: text("extraction_method").default("None"),
    extraction_model: text("extraction_model"),
    extraction_error: text("extraction_error"),
    extracted_at: timestamp("extracted_at", { precision: 3, withTimezone: false, mode: "date" }),
    reviewed_by: text("reviewed_by"),
    reviewed_at: timestamp("reviewed_at", { precision: 3, withTimezone: false, mode: "date" }),
    accepted_by: text("accepted_by"),
    accepted_at: timestamp("accepted_at", { precision: 3, withTimezone: false, mode: "date" }),
    extracted_fields: jsonb("extracted_fields"),
  },
  (table) => [
    index("Document_client_id_idx").on(table.client_id),
    index("Document_case_id_idx").on(table.case_id),
    index("Document_request_id_idx").on(table.request_id),
    index("Document_file_uri_idx").on(table.file_uri),
    index("Document_workspace_id_idx").on(table.workspace_id),
    index("Document_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const fbrNoticeTable = pgTable(
  "FbrNotice",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    demo_mode: text("demo_mode").default("firm"),
    client_id: text("client_id")
      .notNull()
      .references(() => demoClientTable.id, { onDelete: "restrict", onUpdate: "cascade" }),
    client_name: text("client_name"),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    notice_type: text("notice_type").notNull(),
    reference: text("reference"),
    authority: text("authority"),
    tax_year: text("tax_year"),
    issue_date: date("issue_date", { mode: "date" }),
    response_deadline: date("response_deadline", { mode: "date" }),
    assigned_to: text("assigned_to"),
    status: text("status").notNull().default("New"),
    summary: text("summary"),
    draft_response: text("draft_response"),
    submission_note: text("submission_note"),
    supporting_docs: jsonb("supporting_docs"),
  },
  (table) => [
    index("FbrNotice_client_id_idx").on(table.client_id),
    index("FbrNotice_case_id_idx").on(table.case_id),
    index("FbrNotice_workspace_id_idx").on(table.workspace_id),
    index("FbrNotice_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const portalAccessLogTable = pgTable(
  "PortalAccessLog",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    demo_mode: text("demo_mode").default("firm"),
    token_hash: text("token_hash"),
    request_id: text("request_id").references(() => docRequestTable.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    action: text("action").notNull(),
    outcome: text("outcome").notNull(),
    reason: text("reason"),
    item_label: text("item_label"),
    occurred_at: timestamp("occurred_at", { precision: 3, withTimezone: false, mode: "date" }),
  },
  (table) => [
    index("PortalAccessLog_request_id_idx").on(table.request_id),
    index("PortalAccessLog_workspace_id_idx").on(table.workspace_id),
    index("PortalAccessLog_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const reconciliationTable = pgTable(
  "Reconciliation",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    demo_mode: text("demo_mode").default("firm"),
    client_id: text("client_id")
      .notNull()
      .references(() => demoClientTable.id, { onDelete: "restrict", onUpdate: "cascade" }),
    client_name: text("client_name"),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    tax_year: text("tax_year").notNull(),
    opening_assets: doublePrecision("opening_assets").default(0),
    opening_liabilities: doublePrecision("opening_liabilities").default(0),
    closing_assets: doublePrecision("closing_assets").default(0),
    closing_liabilities: doublePrecision("closing_liabilities").default(0),
    reported_income: doublePrecision("reported_income").default(0),
    personal_expenses: doublePrecision("personal_expenses").default(0),
    adjustments: jsonb("adjustments"),
    explanation: text("explanation"),
    status: text("status").default("Draft"),
  },
  (table) => [
    index("Reconciliation_client_id_idx").on(table.client_id),
    index("Reconciliation_case_id_idx").on(table.case_id),
    index("Reconciliation_workspace_id_idx").on(table.workspace_id),
    index("Reconciliation_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const reminderLogTable = pgTable(
  "ReminderLog",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    demo_mode: text("demo_mode").default("firm"),
    reminder_key: text("reminder_key").notNull(),
    occurrence: text("occurrence").notNull(),
    action: text("action").notNull().default("Follow-up logged"),
    client_id: text("client_id").references(() => demoClientTable.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    client_name: text("client_name"),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    request_id: text("request_id").references(() => docRequestTable.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    item_label: text("item_label"),
    due_date: date("due_date", { mode: "date" }),
    note: text("note"),
    actor: text("actor"),
    occurred_at: timestamp("occurred_at", { precision: 3, withTimezone: false, mode: "date" }),
  },
  (table) => [
    index("ReminderLog_client_id_idx").on(table.client_id),
    index("ReminderLog_case_id_idx").on(table.case_id),
    index("ReminderLog_request_id_idx").on(table.request_id),
    index("ReminderLog_workspace_id_idx").on(table.workspace_id),
    index("ReminderLog_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const taskTable = pgTable(
  "Task",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => randomUUID())
      .notNull(),
    created_date: timestamp("created_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .defaultNow(),
    updated_date: timestamp("updated_date", { precision: 3, withTimezone: false, mode: "date" })
      .notNull()
      .$defaultFn(() => new Date()),
    workspace_id: text("workspace_id")
      .notNull()
      .references(() => workspaceTable.id, { onDelete: "cascade", onUpdate: "cascade" }),
    title: text("title").notNull(),
    demo_mode: text("demo_mode").default("firm"),
    description: text("description"),
    client_id: text("client_id").references(() => demoClientTable.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    client_name: text("client_name"),
    case_id: text("case_id").references(() => taxCaseTable.id, { onDelete: "set null", onUpdate: "cascade" }),
    case_title: text("case_title"),
    assigned_to: text("assigned_to"),
    priority: text("priority").default("Medium"),
    due_date: date("due_date", { mode: "date" }),
    status: text("status").notNull().default("To Do"),
    completed_date: date("completed_date", { mode: "date" }),
  },
  (table) => [
    index("Task_client_id_idx").on(table.client_id),
    index("Task_case_id_idx").on(table.case_id),
    index("Task_workspace_id_idx").on(table.workspace_id),
    index("Task_workspace_id_demo_mode_idx").on(table.workspace_id, table.demo_mode),
  ],
);

export const modelTables = {
  User: userTable,
  PasswordResetToken: passwordResetTokenTable,
  Workspace: workspaceTable,
  EmailVerificationCode: emailVerificationCodeTable,
  WorkspaceMember: workspaceMemberTable,
  StoredFile: storedFileTable,
  ActivityLog: activityLogTable,
  ClientLink: clientLinkTable,
  CommunicationLog: communicationLogTable,
  Deadline: deadlineTable,
  DemoClient: demoClientTable,
  DemoProfessional: demoProfessionalTable,
  DocRequest: docRequestTable,
  Document: documentTable,
  FbrNotice: fbrNoticeTable,
  FinancialRecord: financialRecordTable,
  FirmSettings: firmSettingsTable,
  PortalAccessLog: portalAccessLogTable,
  Reconciliation: reconciliationTable,
  ReminderLog: reminderLogTable,
  Task: taskTable,
  TaxCase: taxCaseTable,
} as const;

export const resourceTables = {
  clients: demoClientTable,
  professionals: demoProfessionalTable,
  cases: taxCaseTable,
  tasks: taskTable,
  requests: docRequestTable,
  documents: documentTable,
  notices: fbrNoticeTable,
  deadlines: deadlineTable,
  messages: communicationLogTable,
  reminderLogs: reminderLogTable,
  reconciliations: reconciliationTable,
  financials: financialRecordTable,
  activity: activityLogTable,
  firm: firmSettingsTable,
  links: clientLinkTable,
  portalAccessLogs: portalAccessLogTable,
} as const;
