import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { readBoundedJson } from "@/lib/server/http";
import { passwordResetTokenTable, userTable } from "@/lib/server/schema";
import { store } from "@/lib/server/store";

const inputSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(12).max(128),
});

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin)
    return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
  let payload: unknown;
  try {
    payload = await readBoundedJson(request, 16_000);
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = inputSchema.safeParse(payload);
  if (!parsed.success)
    return NextResponse.json(
      { error: "Use a valid reset link and a password of at least 12 characters." },
      { status: 400 },
    );

  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const password_hash = await hash(parsed.data.password, 12);
  const now = new Date();
  try {
    const changed = await store.transaction(async (transaction) => {
      const token = await transaction.selectOne(passwordResetTokenTable, {
        where: { token_hash: tokenHash },
      });
      if (!token || token.used_at || token.expires_at.getTime() <= now.getTime()) return false;
      const consumed = await transaction.updateRows(
        passwordResetTokenTable,
        { id: token.id, used_at: null, expires_at: { gt: now } },
        { used_at: now },
      );
      if (!consumed.count) return false;
      await transaction.updateRows(
        userTable,
        { id: token.user_id },
        { password_hash, session_version: { increment: 1 } },
      );
      await transaction.updateRows(
        passwordResetTokenTable,
        { user_id: token.user_id, used_at: null },
        { used_at: now },
      );
      return true;
    });
    if (!changed)
      return NextResponse.json({ error: "This reset link is invalid or has expired." }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Password reset failed", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json(
      { error: "The password could not be reset. Request a new link and try again." },
      { status: 500 },
    );
  }
}
