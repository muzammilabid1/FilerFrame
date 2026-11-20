import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { readBoundedJson } from "@/lib/server/http";
import { passwordResetTokenTable, userTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";
import { sendAuthEmail } from "@/lib/server/auth-email";
import { buildBrandedEmail } from "@/lib/server/email-template";

const inputSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
});
const genericResponse = {
  message: "If an account exists with that email, you will receive a reset link shortly.",
};

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin)
    return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
  let payload: unknown;
  try {
    payload = await readBoundedJson(request, 8_000);
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = inputSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });

  const appUrl = process.env.NEXTAUTH_URL;
  if (!appUrl) return NextResponse.json(genericResponse);

  let resetTokenHash: string | null = null;
  try {
    const user = await store.selectOne(userTable, {
      where: { email: parsed.data.email },
      select: { id: true, email: true },
    });
    if (!user) return NextResponse.json(genericResponse);

    const prior = await store.selectOne(passwordResetTokenTable, {
      where: { user_id: user.id, used_at: null, expires_at: { gt: new Date() } },
      orderBy: { created_date: "desc" },
      select: { created_date: true },
    });
    if (prior && Date.now() - prior.created_date.getTime() < 60_000)
      return NextResponse.json(genericResponse);

    const rawToken = randomBytes(32).toString("hex");
    const digest = createHash("sha256").update(rawToken).digest("hex");
    resetTokenHash = digest;
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await store.transaction(async (transaction) => {
      await transaction.updateRows(
        passwordResetTokenTable,
        { user_id: user.id, used_at: null },
        { used_at: new Date() },
      );
      await transaction.insertOne(passwordResetTokenTable, {
        user_id: user.id,
        token_hash: digest,
        expires_at: expiresAt,
      });
    });

    const resetUrl = new URL("/reset-password", appUrl);
    resetUrl.searchParams.set("token", rawToken);
    const email = buildBrandedEmail({
      title: "Reset your password",
      message: "Use the button below to choose a new password for your FilerFrame account.",
      actionLabel: "Reset password",
      actionUrl: resetUrl.href,
      note: "This link expires in one hour and can be used only once.",
    });
    const sent = await sendAuthEmail(user.email, "Reset your FilerFrame password", email.text, email.html);
    if (!sent) {
      await store.updateRows(passwordResetTokenTable, { token_hash: digest }, { used_at: new Date() });
      console.warn("Password reset email is not configured; set SMTP_USER and SMTP_PASS.");
    }
  } catch (error) {
    if (resetTokenHash)
      await store.updateRows(
        passwordResetTokenTable,
        { token_hash: resetTokenHash },
        { used_at: new Date() },
      );
    console.error("Password reset request failed", error instanceof Error ? error.name : "unknown error");
  }
  return NextResponse.json(genericResponse);
}
