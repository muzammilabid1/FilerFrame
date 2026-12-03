import { NextResponse } from "next/server";
import { ApiError } from "@/lib/server/entity-service";
import { enforcePortalRateLimit } from "@/lib/server/portal-rate-limit";
import { requestClientPortalCode } from "@/lib/server/portal-service";

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    await enforcePortalRateLimit(request, "codeRequest");
    const token = request.headers.get("x-portal-token") || "";
    return NextResponse.json(await requestClientPortalCode(token), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    console.error("Client portal code request failed", error);
    return NextResponse.json(
      { ok: false, message: "A verification code could not be sent." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
