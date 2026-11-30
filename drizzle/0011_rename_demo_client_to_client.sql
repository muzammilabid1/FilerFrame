ALTER TABLE "DemoClient" RENAME TO "Client";--> statement-breakpoint
ALTER TABLE "ActivityLog" DROP CONSTRAINT "ActivityLog_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "ClientLink" DROP CONSTRAINT "ClientLink_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "CommunicationLog" DROP CONSTRAINT "CommunicationLog_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "Deadline" DROP CONSTRAINT "Deadline_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "Client" DROP CONSTRAINT "DemoClient_workspace_id_Workspace_id_fk";
--> statement-breakpoint
ALTER TABLE "DocRequest" DROP CONSTRAINT "DocRequest_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "Document" DROP CONSTRAINT "Document_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "FbrNotice" DROP CONSTRAINT "FbrNotice_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "FinancialRecord" DROP CONSTRAINT "FinancialRecord_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "Reconciliation" DROP CONSTRAINT "Reconciliation_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "ReminderLog" DROP CONSTRAINT "ReminderLog_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "Task" DROP CONSTRAINT "Task_client_id_DemoClient_id_fk";
--> statement-breakpoint
ALTER TABLE "TaxCase" DROP CONSTRAINT "TaxCase_client_id_DemoClient_id_fk";
--> statement-breakpoint
DROP INDEX "DemoClient_workspace_id_idx";--> statement-breakpoint
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ClientLink" ADD CONSTRAINT "ClientLink_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "CommunicationLog" ADD CONSTRAINT "CommunicationLog_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Deadline" ADD CONSTRAINT "Deadline_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Client" ADD CONSTRAINT "Client_workspace_id_Workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."Workspace"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "DocRequest" ADD CONSTRAINT "DocRequest_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Document" ADD CONSTRAINT "Document_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FbrNotice" ADD CONSTRAINT "FbrNotice_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "FinancialRecord" ADD CONSTRAINT "FinancialRecord_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Reconciliation" ADD CONSTRAINT "Reconciliation_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "Task" ADD CONSTRAINT "Task_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "TaxCase" ADD CONSTRAINT "TaxCase_client_id_Client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."Client"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Client_workspace_id_idx" ON "Client" USING btree ("workspace_id");