DROP INDEX "ActivityLog_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "ClientLink_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "CommunicationLog_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "Deadline_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "DemoClient_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "DocRequest_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "Document_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "FbrNotice_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "FinancialRecord_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "FirmSettings_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "PortalAccessLog_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "Reconciliation_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "ReminderLog_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "Task_workspace_id_demo_mode_idx";--> statement-breakpoint
DROP INDEX "TaxCase_workspace_id_demo_mode_idx";--> statement-breakpoint
ALTER TABLE "ActivityLog" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "ClientLink" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "CommunicationLog" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "Deadline" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "DemoClient" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "DocRequest" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "Document" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "FbrNotice" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "FinancialRecord" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "FirmSettings" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "PortalAccessLog" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "Reconciliation" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "ReminderLog" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "Task" DROP COLUMN "demo_mode";--> statement-breakpoint
ALTER TABLE "TaxCase" DROP COLUMN "demo_mode";