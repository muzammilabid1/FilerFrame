import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/lib/server/schema";

const globalForDatabase = globalThis as typeof globalThis & {
  filerframePool?: Pool;
};

const pool =
  globalForDatabase.filerframePool ??
  new Pool({
    connectionString: process.env.DATABASE_URL || "postgresql://localhost:5432/filerframe",
    max: process.env.NODE_ENV === "production" ? 10 : 5,
    idleTimeoutMillis: 30_000,
  });

if (process.env.NODE_ENV !== "production") globalForDatabase.filerframePool = pool;

export const database = drizzle({ client: pool, schema });

export async function closeDatabase() {
  await pool.end();
}
