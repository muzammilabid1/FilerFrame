import { NextResponse } from "next/server";
import { ApiError } from "@/lib/server/entity-service";
import { listTrashedDocuments } from "@/lib/server/document-trash";
import { requireWorkspaceUser } from "@/lib/server/require-workspace-user";

export async function GET() {
  try {
    const user = await requireWorkspaceUser();
    return NextResponse.json(await listTrashedDocuments(user.workspaceId));
  } catch (error) {
    if (error instanceof ApiError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Document Trash request failed", error);
    return NextResponse.json({ error: "Trash could not be loaded" }, { status: 500 });
  }
}
