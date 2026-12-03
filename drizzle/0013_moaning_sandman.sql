ALTER TABLE "Document" ADD COLUMN "deleted_at" timestamp (3);--> statement-breakpoint
ALTER TABLE "Document" ADD COLUMN "deleted_by" text;--> statement-breakpoint
ALTER TABLE "Document" ADD CONSTRAINT "Document_deleted_by_User_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."User"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "Document_workspace_deleted_at_idx" ON "Document" USING btree ("workspace_id","deleted_at");