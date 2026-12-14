ALTER TABLE "CommunicationLog" ADD COLUMN "reverses_id" text;--> statement-breakpoint
ALTER TABLE "ReminderLog" ADD COLUMN "communication_log_id" text;--> statement-breakpoint
ALTER TABLE "ReminderLog" ADD COLUMN "reverses_id" text;--> statement-breakpoint
ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_communication_log_id_CommunicationLog_id_fk" FOREIGN KEY ("communication_log_id") REFERENCES "public"."CommunicationLog"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "ReminderLog_communication_log_id_key" ON "ReminderLog" USING btree ("communication_log_id");--> statement-breakpoint
CREATE INDEX "ReminderLog_reverses_id_idx" ON "ReminderLog" USING btree ("reverses_id");