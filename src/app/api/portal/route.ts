import { NextResponse } from "next/server";
import { ApiError } from "@/lib/server/entity-service";
import { getPortalAccessCookie } from "@/lib/server/portal-auth";
import { enforcePortalRateLimit } from "@/lib/server/portal-rate-limit";
import { readClientPortal } from "@/lib/server/portal-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await enforcePortalRateLimit(request);
    const token = request.headers.get("x-portal-token") || "";
    return NextResponse.json(
      await readClientPortal(token, getPortalAccessCookie(request.headers.get("cookie"))),
      {
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } catch (error) {
    if (error instanceof ApiError) {
      const verificationRequired = error.status === 401;
      return NextResponse.json(
        { ok: false, message: error.message, verificationRequired },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    console.error("Client portal read failed", error);
    return NextResponse.json(
      { ok: false, message: "The portal could not be opened." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
