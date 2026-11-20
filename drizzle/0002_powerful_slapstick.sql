CREATE TABLE "EmailVerificationCode" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp (3) NOT NULL,
	"used_at" timestamp (3),
	"attempts" integer DEFAULT 0 NOT NULL,
	"created_date" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "EmailVerificationCode" ADD CONSTRAINT "EmailVerificationCode_user_id_User_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "EmailVerificationCode_user_id_idx" ON "EmailVerificationCode" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "EmailVerificationCode_expires_at_idx" ON "EmailVerificationCode" USING btree ("expires_at");--> statement-breakpoint
UPDATE "User" SET "email_verified" = "created_date" WHERE "email_verified" IS NULL;--> statement-breakpoint
ALTER TABLE "Workspace" DROP COLUMN "practice_type";
