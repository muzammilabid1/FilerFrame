import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { enforcePortalRateLimit } from "@/lib/server/portal-rate-limit";
import { saveClientPortalAnswers } from "@/lib/server/portal-service";
import { getPortalAccessCookie } from "@/lib/server/portal-auth";

const answersSchema = z.object({
  answers: z.array(z.object({ question: z.string().min(1).max(300), answer: z.string().max(2000) })).max(40),
});

export async function PUT(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    await enforcePortalRateLimit(request);
    const parsed = answersSchema.safeParse(await readBoundedJson(request, 100_000));
    if (!parsed.success) throw new ApiError("Invalid answers", 400);
    const result = await saveClientPortalAnswers(
      request.headers.get("x-portal-token") || "",
      parsed.data.answers,
      getPortalAccessCookie(request.headers.get("cookie")),
    );
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    console.error("Client portal answers failed", error);
    return NextResponse.json(
      { ok: false, message: "Your answers could not be saved." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
