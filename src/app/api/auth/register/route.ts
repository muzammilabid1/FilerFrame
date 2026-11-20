import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { hash } from "bcryptjs";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import {
  emailVerificationCodeTable,
  userTable,
  workspaceMemberTable,
  workspaceTable,
} from "@/lib/server/schema";
import { isUniqueViolation, store } from "@/lib/server/store";
import { hashVerificationCode, sendAuthEmail } from "@/lib/server/auth-email";
import { buildBrandedEmail } from "@/lib/server/email-template";

const registrationSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
  practiceName: z.string().trim().min(2).max(120),
});

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const payload = await readBoundedJson(request, 16_000);
    const parsed = registrationSchema.safeParse(payload);
    if (!parsed.success)
      return NextResponse.json({ error: "Check your email and password" }, { status: 400 });

    const existing = await store.selectOne(userTable, {
      where: { email: parsed.data.email },
      select: { id: true },
    });
    if (existing)
      return NextResponse.json(
        { error: "An account already exists with this email. Sign in or reset your password instead." },
        { status: 409 },
      );

    const password_hash = await hash(parsed.data.password, 12);
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const user = await store.transaction(async (tx) => {
      const created = await tx.insertOne(userTable, {
        email: parsed.data.email,
        password_hash,
        name: parsed.data.email.split("@")[0],
      });
      const workspace = await tx.insertOne(workspaceTable, {
        name: parsed.data.practiceName,
      });
      await tx.insertOne(workspaceMemberTable, {
        user_id: created.id,
        workspace_id: workspace.id,
        role: "owner",
      });
      await tx.insertOne(emailVerificationCodeTable, {
        user_id: created.id,
        code_hash: hashVerificationCode(created.id, code),
        expires_at: new Date(Date.now() + 10 * 60 * 1000),
      });
      return created;
    });
    let deliveryConfigured = false;
    try {
      const email = buildBrandedEmail({
        title: "Verify your email",
        message: "Enter this code on the FilerFrame sign-up page to confirm your email address.",
        code,
        note: "This code expires in 10 minutes.",
      });
      deliveryConfigured = await sendAuthEmail(
        user.email,
        "Verify your FilerFrame email",
        email.text,
        email.html,
      );
    } catch (error) {
      console.error(
        "Verification email delivery failed",
        error instanceof Error ? error.name : "unknown error",
      );
    }
    if (!deliveryConfigured) {
      await store.updateRows(
        emailVerificationCodeTable,
        { user_id: user.id, code_hash: hashVerificationCode(user.id, code), used_at: null },
        { used_at: new Date() },
      );
    }
    return NextResponse.json(
      { id: user.id, verificationRequired: true, deliveryConfigured },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    if (isUniqueViolation(error))
      return NextResponse.json(
        { error: "An account already exists with this email. Sign in or reset your password instead." },
        { status: 409 },
      );
    console.error("Registration failed", error);
    return NextResponse.json({ error: "Unable to create your account" }, { status: 500 });
  }
}
