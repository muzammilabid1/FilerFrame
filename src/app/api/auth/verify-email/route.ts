import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { emailVerificationCodeTable, userTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";
import { hashVerificationCode } from "@/lib/server/auth-email";

const schema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  code: z.string().regex(/^\d{6}$/),
});

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const parsed = schema.safeParse(await readBoundedJson(request, 8_000));
    if (!parsed.success) throw new ApiError("Enter the six-digit code from your email", 400);

    const user = await store.selectOne(userTable, { where: { email: parsed.data.email } });
    if (!user) throw new ApiError("This code is invalid or expired. Request a new one.", 400);
    if (user.email_verified) return NextResponse.json({ ok: true });

    const record = await store.selectOne(emailVerificationCodeTable, {
      where: { user_id: user.id, used_at: null, expires_at: { gt: new Date() }, attempts: { lt: 5 } },
      orderBy: { created_date: "desc" },
    });
    if (!record) throw new ApiError("This code is invalid or expired. Request a new one.", 400);

    const digest = Buffer.from(hashVerificationCode(user.id, parsed.data.code), "hex");
    const storedDigest = Buffer.from(record.code_hash, "hex");
    const matches = digest.length === storedDigest.length && timingSafeEqual(digest, storedDigest);
    if (!matches) {
      await store.updateRows(
        emailVerificationCodeTable,
        { id: record.id, used_at: null },
        { attempts: { increment: 1 } },
      );
      throw new ApiError("That code is incorrect. Check it and try again.", 400);
    }

    const now = new Date();
    await store.transaction(async (tx) => {
      const consumed = await tx.updateRows(
        emailVerificationCodeTable,
        { id: record.id, used_at: null, expires_at: { gt: now }, attempts: { lt: 5 } },
        { used_at: now },
      );
      if (!consumed.count) throw new ApiError("This code is invalid or expired. Request a new one.", 400);
      await tx.updateRows(userTable, { id: user.id, email_verified: null }, { email_verified: now });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof SyntaxError) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    console.error("Email verification failed", error);
    return NextResponse.json({ error: "Email could not be verified" }, { status: 500 });
  }
}
