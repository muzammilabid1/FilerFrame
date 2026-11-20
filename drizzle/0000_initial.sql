-- Drizzle baseline for the schema previously created by Prisma migrations.
-- Existing complete installations are recorded without altering their data or tables.
DO $filerframe_baseline$
DECLARE
  existing_table_count integer;
BEGIN
  SELECT COUNT(*) INTO existing_table_count
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_type = 'BASE TABLE'
    AND table_name = ANY (ARRAY['ActivityLog', 'ClientLink', 'CommunicationLog', 'Deadline', 'DemoClient', 'DemoProfessional', 'DocRequest', 'Document', 'FbrNotice', 'FeedbackInterview', 'FinancialRecord', 'FirmSettings', 'PasswordResetToken', 'PortalAccessLog', 'Reconciliation', 'ReminderLog', 'StoredFile', 'Task', 'TaxCase', 'User', 'WorkspaceMember', 'Workspace']);

  IF existing_table_count = 0 THEN
    EXECUTE $ddl$
CREATE TABLE "ActivityLog" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"detail" text,
	"entity_type" text,
	"entity_id" text,
	"client_id" text,
	"client_name" text,
	"case_id" text,
	"occurred_at" timestamp (3)
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "ClientLink" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"request_id" text NOT NULL,
	"client_id" text,
	"case_id" text,
	"token_hash" text NOT NULL,
	"expires_at" timestamp (3) NOT NULL,
	"revoked" boolean DEFAULT false,
	"revoked_at" timestamp (3),
	"issue_count" double precision DEFAULT 1,
	"access_count" double precision DEFAULT 0,
	"last_used_at" timestamp (3),
	"label" text
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "CommunicationLog" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"client_id" text NOT NULL,
	"client_name" text,
	"case_id" text,
	"channel" text DEFAULT 'WhatsApp',
	"message_type" text,
	"language" text DEFAULT 'English',
	"message" text NOT NULL,
	"logged_by" text,
	"status" text DEFAULT 'Drafted',
	"follow_up" boolean DEFAULT false
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "Deadline" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"title" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"category" text NOT NULL,
	"date" date NOT NULL,
	"client_id" text,
	"client_name" text,
	"case_id" text,
	"case_title" text,
	"assigned_to" text,
	"kind" text DEFAULT 'Client specific',
	"notes" text,
	"reminder" boolean DEFAULT true
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "DemoClient" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"name" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"client_type" text DEFAULT 'Individual' NOT NULL,
	"profession" text,
	"city" text,
	"address" text,
	"phone" text,
	"whatsapp" text,
	"email" text,
	"ntn" text,
	"cnic" text,
	"assigned_to" text,
	"status" text DEFAULT 'Active',
	"notes" text,
	"tags" jsonb,
	"date_added" date
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "DemoProfessional" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"name" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"role" text NOT NULL,
	"email" text,
	"initials" text,
	"focus" text,
	"status" text DEFAULT 'Active'
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "DocRequest" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"title" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"client_id" text NOT NULL,
	"client_name" text,
	"case_id" text,
	"case_title" text,
	"message" text,
	"requested_date" date,
	"due_date" date,
	"submitted_date" text,
	"status" text DEFAULT 'Sent',
	"items" jsonb,
	"questions" jsonb
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "Document" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"name" text NOT NULL,
	"filename" text,
	"demo_mode" text DEFAULT 'firm',
	"client_id" text NOT NULL,
	"client_name" text,
	"case_id" text,
	"request_id" text,
	"checklist_label" text,
	"doc_type" text,
	"category" text,
	"status" text DEFAULT 'Received',
	"uploaded_by" text,
	"file_uri" text,
	"uploaded_at" timestamp (3),
	"notes" text,
	"source_uploaded" boolean DEFAULT false,
	"extraction_status" text DEFAULT 'Not analyzed',
	"extraction_method" text DEFAULT 'None',
	"extraction_model" text,
	"extraction_error" text,
	"extracted_at" timestamp (3),
	"reviewed_by" text,
	"reviewed_at" timestamp (3),
	"accepted_by" text,
	"accepted_at" timestamp (3),
	"extracted_fields" jsonb
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "FbrNotice" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"client_id" text NOT NULL,
	"client_name" text,
	"case_id" text,
	"notice_type" text NOT NULL,
	"reference" text,
	"authority" text,
	"tax_year" text,
	"issue_date" date,
	"response_deadline" date,
	"assigned_to" text,
	"status" text DEFAULT 'New' NOT NULL,
	"summary" text,
	"draft_response" text,
	"submission_note" text,
	"supporting_docs" jsonb
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "FeedbackInterview" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"interview_date" date,
	"professional_type" text NOT NULL,
	"years_experience" text,
	"client_count" text,
	"current_method" text,
	"challenges" text,
	"useful_features" jsonb,
	"least_useful" text,
	"missing_features" text,
	"willingness" text NOT NULL,
	"notes" text,
	"interviewer" text,
	"ratings" jsonb
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "FinancialRecord" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"client_id" text NOT NULL,
	"client_name" text,
	"tax_year" text NOT NULL,
	"category" text,
	"label" text NOT NULL,
	"amount" double precision DEFAULT 0,
	"detail" text,
	"confirmed" boolean DEFAULT true,
	"source" text
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "FirmSettings" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"firm_name" text NOT NULL,
	"tagline" text,
	"address" text,
	"city" text,
	"ntn" text,
	"email" text,
	"phone" text,
	"default_tax_year" text,
	"disclaimer" text
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "PasswordResetToken" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp (3) NOT NULL,
	"used_at" timestamp (3),
	"created_date" timestamp (3) DEFAULT now() NOT NULL
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "PortalAccessLog" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"token_hash" text,
	"request_id" text,
	"action" text NOT NULL,
	"outcome" text NOT NULL,
	"reason" text,
	"item_label" text,
	"occurred_at" timestamp (3)
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "Reconciliation" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"client_id" text NOT NULL,
	"client_name" text,
	"case_id" text,
	"tax_year" text NOT NULL,
	"opening_assets" double precision DEFAULT 0,
	"opening_liabilities" double precision DEFAULT 0,
	"closing_assets" double precision DEFAULT 0,
	"closing_liabilities" double precision DEFAULT 0,
	"reported_income" double precision DEFAULT 0,
	"personal_expenses" double precision DEFAULT 0,
	"adjustments" jsonb,
	"explanation" text,
	"status" text DEFAULT 'Draft'
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "ReminderLog" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"reminder_key" text NOT NULL,
	"occurrence" text NOT NULL,
	"action" text DEFAULT 'Follow-up logged' NOT NULL,
	"client_id" text,
	"client_name" text,
	"case_id" text,
	"request_id" text,
	"item_label" text,
	"due_date" date,
	"note" text,
	"actor" text,
	"occurred_at" timestamp (3)
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "StoredFile" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"object_key" text NOT NULL,
	"file_name" text NOT NULL,
	"content_type" text NOT NULL,
	"size" integer NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "Task" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"title" text NOT NULL,
	"demo_mode" text DEFAULT 'firm',
	"description" text,
	"client_id" text,
	"client_name" text,
	"case_id" text,
	"case_title" text,
	"assigned_to" text,
	"priority" text DEFAULT 'Medium',
	"due_date" date,
	"status" text DEFAULT 'To Do' NOT NULL,
	"completed_date" date
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "TaxCase" (
	"id" text PRIMARY KEY NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL,
	"workspace_id" text NOT NULL,
	"case_id" text,
	"demo_mode" text DEFAULT 'firm',
	"client_id" text NOT NULL,
	"client_name" text,
	"title" text NOT NULL,
	"service_type" text NOT NULL,
	"tax_year" text,
	"assigned_to" text,
	"priority" text DEFAULT 'Medium',
	"start_date" date,
	"due_date" date,
	"status" text NOT NULL,
	"description" text,
	"notes" text,
	"progress" double precision DEFAULT 0,
	"checklist" jsonb
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "User" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"email_verified" timestamp (3),
	"session_version" integer DEFAULT 0 NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "WorkspaceMember" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"workspace_id" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL
);
$ddl$;
    EXECUTE $ddl$
CREATE TABLE "Workspace" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL,
	"updated_date" timestamp (3) NOT NULL
);
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ClientLink" ADD CONSTRAINT "ClientLink_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ClientLink" ADD CONSTRAINT "ClientLink_request_id_DocRequest_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."DocRequest"("id") ON DELETE restrict ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ClientLink" ADD CONSTRAINT "ClientLink_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ClientLink" ADD CONSTRAINT "ClientLink_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "CommunicationLog" ADD CONSTRAINT "CommunicationLog_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "CommunicationLog" ADD CONSTRAINT "CommunicationLog_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE restrict ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "CommunicationLog" ADD CONSTRAINT "CommunicationLog_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Deadline" ADD CONSTRAINT "Deadline_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Deadline" ADD CONSTRAINT "Deadline_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Deadline" ADD CONSTRAINT "Deadline_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "DemoClient" ADD CONSTRAINT "DemoClient_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "DemoProfessional" ADD CONSTRAINT "DemoProfessional_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "DocRequest" ADD CONSTRAINT "DocRequest_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "DocRequest" ADD CONSTRAINT "DocRequest_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE restrict ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "DocRequest" ADD CONSTRAINT "DocRequest_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Document" ADD CONSTRAINT "Document_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Document" ADD CONSTRAINT "Document_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE restrict ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Document" ADD CONSTRAINT "Document_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Document" ADD CONSTRAINT "Document_request_id_DocRequest_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."DocRequest"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Document" ADD CONSTRAINT "Document_file_uri_StoredFile_id_fk" FOREIGN KEY ("file_uri") REFERENCES "public"."StoredFile"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "FbrNotice" ADD CONSTRAINT "FbrNotice_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "FbrNotice" ADD CONSTRAINT "FbrNotice_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE restrict ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "FbrNotice" ADD CONSTRAINT "FbrNotice_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "FeedbackInterview" ADD CONSTRAINT "FeedbackInterview_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "FinancialRecord" ADD CONSTRAINT "FinancialRecord_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "FinancialRecord" ADD CONSTRAINT "FinancialRecord_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE restrict ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "FirmSettings" ADD CONSTRAINT "FirmSettings_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_user_id_User_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "PortalAccessLog" ADD CONSTRAINT "PortalAccessLog_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "PortalAccessLog" ADD CONSTRAINT "PortalAccessLog_request_id_DocRequest_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."DocRequest"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Reconciliation" ADD CONSTRAINT "Reconciliation_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Reconciliation" ADD CONSTRAINT "Reconciliation_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE restrict ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Reconciliation" ADD CONSTRAINT "Reconciliation_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_request_id_DocRequest_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."DocRequest"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "StoredFile" ADD CONSTRAINT "StoredFile_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Task" ADD CONSTRAINT "Task_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Task" ADD CONSTRAINT "Task_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "Task" ADD CONSTRAINT "Task_case_id_TaxCase_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."TaxCase"("id") ON DELETE set null ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "TaxCase" ADD CONSTRAINT "TaxCase_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "TaxCase" ADD CONSTRAINT "TaxCase_client_id_DemoClient_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."DemoClient"("id") ON DELETE restrict ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "WorkspaceMember" ADD CONSTRAINT "WorkspaceMember_user_id_User_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
ALTER TABLE "WorkspaceMember" ADD CONSTRAINT "WorkspaceMember_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ActivityLog_client_id_idx" ON "ActivityLog" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ActivityLog_case_id_idx" ON "ActivityLog" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ActivityLog_workspace_id_idx" ON "ActivityLog" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ActivityLog_workspace_id_demo_mode_idx" ON "ActivityLog" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ClientLink_client_id_idx" ON "ClientLink" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ClientLink_case_id_idx" ON "ClientLink" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ClientLink_request_id_idx" ON "ClientLink" USING btree ("request_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ClientLink_workspace_id_idx" ON "ClientLink" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ClientLink_workspace_id_demo_mode_idx" ON "ClientLink" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE UNIQUE INDEX "ClientLink_token_hash_key" ON "ClientLink" USING btree ("token_hash");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "CommunicationLog_client_id_idx" ON "CommunicationLog" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "CommunicationLog_case_id_idx" ON "CommunicationLog" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "CommunicationLog_workspace_id_idx" ON "CommunicationLog" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "CommunicationLog_workspace_id_demo_mode_idx" ON "CommunicationLog" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Deadline_client_id_idx" ON "Deadline" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Deadline_case_id_idx" ON "Deadline" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Deadline_workspace_id_idx" ON "Deadline" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Deadline_workspace_id_demo_mode_idx" ON "Deadline" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "DemoClient_workspace_id_idx" ON "DemoClient" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "DemoClient_workspace_id_demo_mode_idx" ON "DemoClient" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "DemoProfessional_workspace_id_idx" ON "DemoProfessional" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "DemoProfessional_workspace_id_demo_mode_idx" ON "DemoProfessional" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "DocRequest_client_id_idx" ON "DocRequest" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "DocRequest_case_id_idx" ON "DocRequest" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "DocRequest_workspace_id_idx" ON "DocRequest" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "DocRequest_workspace_id_demo_mode_idx" ON "DocRequest" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Document_client_id_idx" ON "Document" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Document_case_id_idx" ON "Document" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Document_request_id_idx" ON "Document" USING btree ("request_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Document_file_uri_idx" ON "Document" USING btree ("file_uri");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Document_workspace_id_idx" ON "Document" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Document_workspace_id_demo_mode_idx" ON "Document" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FbrNotice_client_id_idx" ON "FbrNotice" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FbrNotice_case_id_idx" ON "FbrNotice" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FbrNotice_workspace_id_idx" ON "FbrNotice" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FbrNotice_workspace_id_demo_mode_idx" ON "FbrNotice" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FeedbackInterview_workspace_id_idx" ON "FeedbackInterview" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FinancialRecord_client_id_idx" ON "FinancialRecord" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FinancialRecord_workspace_id_idx" ON "FinancialRecord" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FinancialRecord_workspace_id_demo_mode_idx" ON "FinancialRecord" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FirmSettings_workspace_id_idx" ON "FirmSettings" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "FirmSettings_workspace_id_demo_mode_idx" ON "FirmSettings" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "PasswordResetToken_user_id_idx" ON "PasswordResetToken" USING btree ("user_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "PasswordResetToken_expires_at_idx" ON "PasswordResetToken" USING btree ("expires_at");
$ddl$;
    EXECUTE $ddl$
CREATE UNIQUE INDEX "PasswordResetToken_token_hash_key" ON "PasswordResetToken" USING btree ("token_hash");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "PortalAccessLog_request_id_idx" ON "PortalAccessLog" USING btree ("request_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "PortalAccessLog_workspace_id_idx" ON "PortalAccessLog" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "PortalAccessLog_workspace_id_demo_mode_idx" ON "PortalAccessLog" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Reconciliation_client_id_idx" ON "Reconciliation" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Reconciliation_case_id_idx" ON "Reconciliation" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Reconciliation_workspace_id_idx" ON "Reconciliation" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Reconciliation_workspace_id_demo_mode_idx" ON "Reconciliation" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ReminderLog_client_id_idx" ON "ReminderLog" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ReminderLog_case_id_idx" ON "ReminderLog" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ReminderLog_request_id_idx" ON "ReminderLog" USING btree ("request_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ReminderLog_workspace_id_idx" ON "ReminderLog" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "ReminderLog_workspace_id_demo_mode_idx" ON "ReminderLog" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "StoredFile_workspace_id_idx" ON "StoredFile" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE UNIQUE INDEX "StoredFile_object_key_key" ON "StoredFile" USING btree ("object_key");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Task_client_id_idx" ON "Task" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Task_case_id_idx" ON "Task" USING btree ("case_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Task_workspace_id_idx" ON "Task" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "Task_workspace_id_demo_mode_idx" ON "Task" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "TaxCase_client_id_idx" ON "TaxCase" USING btree ("client_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "TaxCase_workspace_id_idx" ON "TaxCase" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "TaxCase_workspace_id_demo_mode_idx" ON "TaxCase" USING btree ("workspace_id","demo_mode");
$ddl$;
    EXECUTE $ddl$
CREATE UNIQUE INDEX "User_email_key" ON "User" USING btree ("email");
$ddl$;
    EXECUTE $ddl$
CREATE INDEX "WorkspaceMember_workspace_id_idx" ON "WorkspaceMember" USING btree ("workspace_id");
$ddl$;
    EXECUTE $ddl$
CREATE UNIQUE INDEX "WorkspaceMember_user_id_workspace_id_key" ON "WorkspaceMember" USING btree ("user_id","workspace_id");
$ddl$;
  ELSIF existing_table_count = 22 THEN
    RAISE NOTICE 'Existing FilerFrame schema found; preserving it and marking this baseline as applied.';
  ELSIF existing_table_count = 21
    AND NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PasswordResetToken') THEN
    EXECUTE 'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "session_version" integer NOT NULL DEFAULT 0';
    EXECUTE $ddl$
CREATE TABLE "PasswordResetToken" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL,
  "token_hash" text NOT NULL,
  "expires_at" timestamp (3) NOT NULL,
  "used_at" timestamp (3),
  "created_date" timestamp (3) DEFAULT now() NOT NULL
)
$ddl$;
    EXECUTE 'CREATE UNIQUE INDEX "PasswordResetToken_token_hash_key" ON "PasswordResetToken" USING btree ("token_hash")';
    EXECUTE 'CREATE INDEX "PasswordResetToken_user_id_idx" ON "PasswordResetToken" USING btree ("user_id")';
    EXECUTE 'CREATE INDEX "PasswordResetToken_expires_at_idx" ON "PasswordResetToken" USING btree ("expires_at")';
    EXECUTE 'ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_user_id_User_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade';
  ELSE
    RAISE EXCEPTION 'Found % of 22 expected FilerFrame tables. No schema changes were made; inspect the database before migrating.', existing_table_count
      USING ERRCODE = '55000';
  END IF;
END
$filerframe_baseline$;
