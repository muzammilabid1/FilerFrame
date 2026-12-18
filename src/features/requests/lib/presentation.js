import { capitalizeInitial } from "@/lib/format";

export function formatRequestTitle(title, clientName) {
  if (typeof title !== "string") return "";

  const cleanedTitle = title.trim().replace(/\s+[—–·]\s+/g, " ");
  const client = typeof clientName === "string" ? clientName.trim() : "";
  if (!client) return cleanedTitle;

  const escapedClientName = client.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return cleanedTitle.replace(
    new RegExp(`(?:[—–·]| )\\s*${escapedClientName}$`, "i"),
    ` for ${capitalizeInitial(client)}`,
  );
}
