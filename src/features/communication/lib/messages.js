import { db } from "@/lib/data/client";
import { capitalizeInitial, fmtDate, formatLinkedTitle } from "@/lib/format";
import { normalizeWhatsAppNumber } from "@/features/communication/lib/whatsapp";

// `portalLink` is the token-checked client portal address. Never substitute an
// unprotected staff preview URL when a capability link is missing.
export function buildRequestMessage({
  request,
  practiceName,
  serviceLabel,
  language = "English",
  portalLink,
}) {
  const items = request.items || [];
  const documents = items.map((item) => `• ${item.label}`).join("\n");
  const due = request.due_date ? fmtDate(request.due_date) : "";
  const link = portalLink || "";

  const closing = {
    English: "If anything is unclear, reply on this number and we will guide you.",
    "Roman Urdu": "Agar koi cheez clear na ho to isi number par reply kar dein, hum guide kar denge.",
    Urdu: "اگر کوئی بات واضح نہ ہو تو اسی نمبر پر جواب دیں، ہم رہنمائی کر دیں گے۔",
  };

  return [
    language === "English"
      ? `Assalam-o-Alaikum ${capitalizeInitial(request.client_name)},`
      : `السلام علیکم ${capitalizeInitial(request.client_name)},`,
    "",
    `We are working on your ${serviceLabel || "tax matter"}${request.case_title ? ` (${formatLinkedTitle(request.case_title, request.client_name)})` : ""}.`,
    "Please share clear photos or PDF copies of the following:",
    documents,
    due ? `Kindly send them by ${due}.` : "",
    "",
    portalLink ? "You can upload everything through this secure link. No account is needed:" : "",
    link,
    "",
    portalLink ? "" : "We will send you a secure upload link shortly.",
    "",
    closing[language] || closing.English,
    "",
    "Regards,",
    practiceName,
  ]
    .filter((line) => line !== "")
    .join("\n");
}

// A reminder never carries financial figures or identity numbers.
export function buildReminderMessage({ clientName, practiceName, label, caseTitle, dueDate, days }) {
  const due = dueDate ? fmtDate(dueDate) : "";
  const timing =
    days === null || days === undefined
      ? ""
      : days < 0
        ? `This was due on ${due}, and is still outstanding.`
        : days === 0
          ? `This is due today (${due}).`
          : `Kindly send it by ${due}.`;

  return [
    `Assalam-o-Alaikum ${capitalizeInitial(clientName)},`,
    "",
    `A gentle reminder about your tax matter${caseTitle ? ` (${caseTitle})` : ""}.`,
    `Still pending from your side: ${label}.`,
    timing,
    "",
    "You can reply here with a clear photo or PDF, or use the upload link sent earlier.",
    "",
    "Regards,",
    practiceName,
  ]
    .filter((line) => line !== "")
    .join("\n");
}

// Click-to-chat only. This opens WhatsApp with a prepared draft; it never sends
// anything by itself and no delivery status is claimed.
export const openWhatsApp = (phone, text) => {
  const number = normalizeWhatsAppNumber(phone);
  if (!number) return false;
  window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  return true;
};

export async function logCommunication({
  actor,
  clientId,
  clientName,
  caseId,
  channel = "WhatsApp",
  messageType = "Document request",
  language = "English",
  message,
  status,
}) {
  return db.messages.create({
    client_id: clientId,
    client_name: clientName,
    case_id: caseId,
    channel,
    message_type: messageType,
    language,
    message,
    logged_by: actor,
    status,
    follow_up: ["Contact logged", "Follow-up logged"].includes(status),
  });
}
