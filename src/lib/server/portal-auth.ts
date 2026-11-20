import { createHmac, timingSafeEqual } from "node:crypto";

export const PORTAL_ACCESS_COOKIE = "filerframe_portal_access";
export const PORTAL_ACCESS_TTL_SECONDS = 12 * 60 * 60;

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is not configured");
  return value;
}

export function hashPortalVerificationCode(linkId: string, code: string) {
  return createHmac("sha256", secret()).update(`portal:${linkId}:${code}`).digest("hex");
}

export function createPortalAccessSession(linkId: string, tokenHash: string, linkExpiresAt: Date) {
  const expiresAt = new Date(
    Math.min(Date.now() + PORTAL_ACCESS_TTL_SECONDS * 1000, linkExpiresAt.getTime()),
  );
  const payload = Buffer.from(JSON.stringify({ linkId, tokenHash, expiresAt: expiresAt.getTime() })).toString(
    "base64url",
  );
  const signature = createHmac("sha256", secret()).update(payload).digest("base64url");
  return { value: `${payload}.${signature}`, expiresAt };
}

export function getPortalAccessCookie(cookieHeader: string | null) {
  const pair = cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${PORTAL_ACCESS_COOKIE}=`));
  return pair ? pair.slice(PORTAL_ACCESS_COOKIE.length + 1) : "";
}

export function hasPortalAccessSession(value: string, linkId: string, tokenHash: string, now = Date.now()) {
  const [payload, suppliedSignature, extra] = value.split(".");
  if (!payload || !suppliedSignature || extra) return false;
  const expectedSignature = createHmac("sha256", secret()).update(payload).digest("base64url");
  const expected = Buffer.from(expectedSignature);
  const supplied = Buffer.from(suppliedSignature);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return false;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return (
      session.linkId === linkId &&
      session.tokenHash === tokenHash &&
      Number.isSafeInteger(session.expiresAt) &&
      session.expiresAt > now
    );
  } catch {
    return false;
  }
}
