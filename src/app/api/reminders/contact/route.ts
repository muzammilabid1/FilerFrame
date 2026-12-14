import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/server/entity-service";
import { readBoundedJson } from "@/lib/server/http";
import { logReminderContact, undoReminderContact } from "@/lib/server/reminder-contact-service";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";

const logSchema = z.object({
  operation: z.literal("log"),
  data: z.object({
    reminderKey: z.string().min(1).max(240),
    occurrence: z.string().min(1).max(32),
    channel: z.string().min(1).max(60),
    messageType: z.string().min(1).max(100),
    language: z.string().min(1).max(40),
    message: z.string().min(1).max(12_000),
  }),
});
const undoSchema = z.object({
  operation: z.literal("undo"),
  communicationLogId: z.string().min(1).max(64).optional(),
  reminderLogId: z.string().min(1).max(64).optional(),
});
const operationSchema = z.discriminatedUnion("operation", [logSchema, undoSchema]);

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).origin !== new URL(request.url).origin)
      throw new ApiError("Cross-origin request rejected", 403);
    const user = await requireWorkspaceUser();
    if (["read_only", "viewer"].includes(user.workspaceRole)) throw new ApiError("Permission denied", 403);
    const parsed = operationSchema.safeParse(await readBoundedJson(request, 20_000));
    if (!parsed.success) throw new ApiError("Invalid reminder contact request", 400);
    if (
      parsed.data.operation === "undo" &&
      Boolean(parsed.data.communicationLogId) === Boolean(parsed.data.reminderLogId)
    ) {
      throw new ApiError("Choose exactly one contact entry to undo.", 400);
    }

    const result =
      parsed.data.operation === "log"
        ? await logReminderContact(user.workspaceId, user.id, parsed.data.data)
        : await undoReminderContact(user.workspaceId, user.id, parsed.data);

    return NextResponse.json(result, {
      status: parsed.data.operation === "log" ? 201 : 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    console.error("Linked reminder contact failed", error);
    return NextResponse.json(
      { error: "The contact record could not be saved. Please try again." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
