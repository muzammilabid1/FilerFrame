import { db } from "@/lib/data/client";

export async function logActivity(entry) {
  return db.activity.create({
    occurred_at: new Date().toISOString(),
    actor: entry.actor || "Practice member",
    ...entry,
  });
}
