import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { hashVerificationCode, sendAuthEmail } from "@/lib/server/auth-email";
import { buildBrandedEmail } from "@/lib/server/email-template";
import { emailVerificationCodeTable, userTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";

const schema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
});
const genericMessage = "If the account needs verification, a new code will be sent.";

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const parsed = schema.safeParse(await readBoundedJson(request, 8_000));
    if (!parsed.success) throw new ApiError("Enter a valid email address", 400);

    const user = await store.selectOne(userTable, { where: { email: parsed.data.email } });
    if (!user || user.email_verified) return NextResponse.json({ message: genericMessage });
    const latest = await store.selectOne(emailVerificationCodeTable, {
      where: { user_id: user.id, used_at: null },
      orderBy: { created_date: "desc" },
    });
    if (latest && Date.now() - latest.created_date.getTime() < 60_000)
      return NextResponse.json({ message: genericMessage });

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const code_hash = hashVerificationCode(user.id, code);
    await store.transaction(async (tx) => {
      await tx.updateRows(
        emailVerificationCodeTable,
        { user_id: user.id, used_at: null },
        { used_at: new Date() },
      );
      await tx.insertOne(emailVerificationCodeTable, {
        user_id: user.id,
        code_hash,
        expires_at: new Date(Date.now() + 10 * 60 * 1000),
      });
    });

    try {
      const email = buildBrandedEmail({
        title: "Your verification code",
        message: "Enter this code on the FilerFrame sign-up page to confirm your email address.",
        code,
        note: "This code expires in 10 minutes.",
      });
      const sent = await sendAuthEmail(
        user.email,
        "Your FilerFrame verification code",
        email.text,
        email.html,
      );
      if (!sent) {
        await store.updateRows(
          emailVerificationCodeTable,
          { user_id: user.id, code_hash, used_at: null },
          { used_at: new Date() },
        );
        console.warn("Verification email is not configured; set SMTP_USER and SMTP_PASS.");
      }
    } catch (error) {
      await store.updateRows(
        emailVerificationCodeTable,
        { user_id: user.id, code_hash, used_at: null },
        { used_at: new Date() },
      );
      console.error(
        "Verification email delivery failed",
        error instanceof Error ? error.name : "unknown error",
      );
    }
    return NextResponse.json({ message: genericMessage });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof SyntaxError) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    console.error("Verification code resend failed", error);
    return NextResponse.json({ error: "A verification code could not be sent" }, { status: 500 });
  }
}
