import { config as loadEnv } from "dotenv";
import { defineConfig } from "drizzle-kit";

loadEnv({ path: ".env.staging.local", override: true });

const connectionString = process.env.DATABASE_URL;
if (process.env.DEPLOY_TARGET !== "staging") {
  throw new Error("Set DEPLOY_TARGET=staging in .env.staging.local before running staging migrations.");
}
if (!connectionString) {
  throw new Error("Add the Neon staging DATABASE_URL to the ignored .env.staging.local file.");
}

const hostname = new URL(connectionString).hostname;
if (!hostname.endsWith(".neon.tech")) {
  throw new Error("Staging migrations only run against a Neon database hostname.");
}
if (hostname.includes("-pooler")) {
  throw new Error(
    "Use Neon's direct (unpooled) connection string for migrations; keep the pooled string for Vercel runtime later.",
  );
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/server/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: connectionString },
});
