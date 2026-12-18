export const pkr = (value) =>
  `PKR ${Number(value || 0).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

export const pkrCompact = (value) => {
  const n = Number(value || 0);
  const abs = Math.abs(n);
  if (abs >= 10000000) return `PKR ${(n / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `PKR ${(n / 100000).toFixed(2)} Lac`;
  if (abs >= 1000) return `PKR ${(n / 1000).toFixed(1)}k`;
  return pkr(n);
};

export const fmtDate = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

export const fmtDay = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
};

export const fmtDateTime = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
};

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const daysUntil = (value) => {
  if (!value) return null;
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return null;
  const day = 24 * 60 * 60 * 1000;
  const now = new Date(todayISO() + "T00:00:00Z");
  return Math.round((Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate()) - now.getTime()) / day);
};

export const isOverdue = (date, status) => {
  if (!date || status === "Completed" || status === "Closed") return false;
  const diff = daysUntil(date);
  return diff !== null && diff < 0;
};

export const initials = (name = "") =>
  name
    .replace(/[^\p{L}\s&]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

export const capitalizeInitial = (value = "") => {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed ? `${trimmed[0].toLocaleUpperCase()}${trimmed.slice(1)}` : "";
};

export const capitalizeNameInText = (text, name) => {
  if (typeof text !== "string" || typeof name !== "string" || !name.trim()) return text;
  const escapedName = name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const namePattern = new RegExp(`(^|[^\\p{L}\\p{N}])${escapedName}(?=$|[^\\p{L}\\p{N}])`, "giu");
  return text.replace(namePattern, (_, prefix) => `${prefix}${capitalizeInitial(name)}`);
};

export const formatLinkedTitle = (title, linkedName) => {
  if (typeof title !== "string") return "";

  const value = title.trim();
  const name = typeof linkedName === "string" ? linkedName.trim() : "";
  if (name) {
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const suffix = new RegExp(`\\s+[\u2014\u2013·]\\s*${escapedName}$`, "i");
    if (suffix.test(value)) {
      return `${value.replace(suffix, "").trim()} for ${capitalizeInitial(name)}`;
    }
  }

  return value.replace(/\s+[\u2014\u2013]\s+/g, ", ").replace(/\s+·\s+/g, " ");
};

export const relative = (iso) => {
  if (!iso) return "-";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "-";
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days} day${days > 1 ? "s" : ""} ago`;
  return fmtDate(iso);
};

export const estimateProgress = (kase) => {
  if (!kase) return 0;
  if (kase.status === "Completed") return 100;
  const checklist = kase.checklist || [];
  if (checklist.length) {
    const done = checklist.filter((item) => item.status === "Received").length;
    return Math.round((done / checklist.length) * 100);
  }
  return kase.progress || 0;
};

export const sortByDate = (items, key = "date", direction = 1) =>
  [...items].sort((a, b) => {
    const av = new Date(a[key] || 0).getTime();
    const bv = new Date(b[key] || 0).getTime();
    return (av - bv) * direction;
  });
