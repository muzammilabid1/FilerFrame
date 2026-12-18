import { capitalizeInitial } from "@/lib/format";

export function formatRequestTitle(title, clientName) {
  if (typeof title !== "string") return "";

  const formattedTitle = title.trim().replace(/\s+[—–]\s+/g, " · ");
  const client = typeof clientName === "string" ? clientName.trim() : "";
  if (!client) return formattedTitle;

  const escapedClientName = client.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return formattedTitle.replace(
    new RegExp(` · ${escapedClientName}$`, "i"),
    ` · ${capitalizeInitial(client)}`,
  );
}
