import { createHmac } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import { ApiError } from "@/lib/server/entity-service";
import { database } from "@/lib/server/database";
import { portalRateLimitTable } from "@/lib/server/schema";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const POLICIES = {
  portal: {
    limit: 120,
    windowMs: 10 * MINUTE,
    message: "Too many portal requests. Please wait a few minutes and try again.",
  },
  codeRequest: {
    limit: 5,
    windowMs: 60 * MINUTE,
    message: "Too many code requests. Please wait before requesting another code.",
  },
  codeVerify: {
    limit: 20,
    windowMs: 10 * MINUTE,
    message: "Too many code attempts. Please wait a few minutes and try again.",
  },
  upload: {
    limit: 20,
    windowMs: 60 * MINUTE,
    message: "Too many uploads from this connection. Please wait before trying again.",
  },
} as const;

type PolicyName = keyof typeof POLICIES;
type Consume = (
  keyHash: string,
  now: Date,
  policy: (typeof POLICIES)[PolicyName],
) => Promise<{
  attempts: number;
  blockedUntil: Date | null;
}>;

function clientAddress(request: Request) {
  const direct = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip");
  if (direct?.trim()) return direct.trim().slice(0, 100);

  // Use the last proxy-added address; deployment proxies must overwrite or append
  // their trusted client address to this header.
  const forwarded = request.headers.get("x-forwarded-for");
  const chain = forwarded
    ?.split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return chain?.at(-1)?.slice(0, 100) || "";
}

function hashKey(address: string, policy: PolicyName, secret: string) {
  return createHmac("sha256", secret).update(`${policy}:${address}`).digest("hex");
}

async function consumeAttempt(
  keyHash: string,
  now: Date,
  policy: (typeof POLICIES)[PolicyName],
): Promise<{ attempts: number; blockedUntil: Date | null }> {
  const windowStartedAt = new Date(Math.floor(now.getTime() / policy.windowMs) * policy.windowMs);
  const expiresAt = new Date(now.getTime() + DAY);
  const blockedUntil = new Date(now.getTime() + policy.windowMs);
  const table = portalRateLimitTable;

  await database.delete(table).where(lt(table.expires_at, now));
  const [row] = await database
    .insert(table)
    .values({
      key_hash: keyHash,
      window_started_at: windowStartedAt,
      attempts: 1,
      blocked_until: null,
      expires_at: expiresAt,
    })
    .onConflictDoUpdate({
      target: table.key_hash,
      set: {
        window_started_at: sql`CASE
          WHEN ${table.blocked_until} > ${now} THEN ${table.window_started_at}
          WHEN ${table.window_started_at} < ${windowStartedAt} THEN ${windowStartedAt}
          ELSE ${table.window_started_at}
        END`,
        attempts: sql`CASE
          WHEN ${table.blocked_until} > ${now} THEN ${table.attempts}
          WHEN ${table.window_started_at} < ${windowStartedAt} THEN 1
          ELSE ${table.attempts} + 1
        END`,
        blocked_until: sql`CASE
          WHEN ${table.blocked_until} > ${now} THEN ${table.blocked_until}
          WHEN ${table.window_started_at} < ${windowStartedAt} THEN NULL
          WHEN ${table.attempts} >= ${policy.limit} THEN ${blockedUntil}
          ELSE NULL
        END`,
        expires_at: expiresAt,
      },
    })
    .returning({ attempts: table.attempts, blockedUntil: table.blocked_until });

  return { attempts: Number(row?.attempts || 0), blockedUntil: row?.blockedUntil || null };
}

export async function enforcePortalRateLimit(
  request: Request,
  name: PolicyName = "portal",
  consume: Consume = consumeAttempt,
) {
  const address = clientAddress(request);
  if (!address && process.env.NODE_ENV === "production")
    throw new ApiError("Secure portal access is not configured on this server.", 503);
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new ApiError("Secure portal access is not configured on this server.", 503);

  const policy = POLICIES[name];
  const now = new Date();
  const result = await consume(hashKey(address || "local", name, secret), now, policy);
  if (result.blockedUntil && result.blockedUntil.getTime() > now.getTime())
    throw new ApiError(policy.message, 429);
  if (result.attempts > policy.limit) throw new ApiError(policy.message, 429);
}
