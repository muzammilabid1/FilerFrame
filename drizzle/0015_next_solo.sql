CREATE TABLE "PortalRateLimit" (
	"key_hash" text PRIMARY KEY NOT NULL,
	"window_started_at" timestamp (3) NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"blocked_until" timestamp (3),
	"expires_at" timestamp (3) NOT NULL
);
--> statement-breakpoint
CREATE INDEX "PortalRateLimit_expires_at_idx" ON "PortalRateLimit" USING btree ("expires_at");