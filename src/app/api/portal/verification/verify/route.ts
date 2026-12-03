import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { enforcePortalRateLimit } from "@/lib/server/portal-rate-limit";
import { PORTAL_ACCESS_COOKIE, PORTAL_ACCESS_TTL_SECONDS } from "@/lib/server/portal-auth";
import { verifyClientPortalCode } from "@/lib/server/portal-service";

const schema = z.object({ code: z.string().regex(/^\d{6}$/) });

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    await enforcePortalRateLimit(request, "codeVerify");
    const parsed = schema.safeParse(await readBoundedJson(request, 8_000));
    if (!parsed.success) throw new ApiError("Enter the six-digit code from your email.", 400);

    const token = request.headers.get("x-portal-token") || "";
    const result = await verifyClientPortalCode(token, parsed.data.code);
    const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    const remainingSeconds = Math.max(1, Math.ceil((result.expiresAt.getTime() - Date.now()) / 1000));
    response.cookies.set(PORTAL_ACCESS_COOKIE, result.sessionValue, {
      httpOnly: true,
      secure: new URL(request.url).protocol === "https:",
      sameSite: "strict",
      path: "/api/portal",
      maxAge: Math.min(PORTAL_ACCESS_TTL_SECONDS, remainingSeconds),
    });
    return response;
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    if (error instanceof SyntaxError)
      return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
    console.error("Client portal code verification failed", error);
    return NextResponse.json(
      { ok: false, message: "The code could not be verified." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
