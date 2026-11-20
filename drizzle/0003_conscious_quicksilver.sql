CREATE TABLE "PortalVerificationCode" (
	"id" text PRIMARY KEY NOT NULL,
	"link_id" text NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp (3) NOT NULL,
	"used_at" timestamp (3),
	"attempts" integer DEFAULT 0 NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "PortalVerificationCode" ADD CONSTRAINT "PortalVerificationCode_link_id_ClientLink_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."ClientLink"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "PortalVerificationCode_link_id_idx" ON "PortalVerificationCode" USING btree ("link_id");--> statement-breakpoint
CREATE INDEX "PortalVerificationCode_expires_at_idx" ON "PortalVerificationCode" USING btree ("expires_at");