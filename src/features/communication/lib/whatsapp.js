export function normalizeWhatsAppNumber(phone) {
  const input = String(phone || "").trim();
  let number = input.replace(/\D/g, "");
  if (!number) return "";

  if (number.startsWith("00")) number = number.slice(2);
  if (number.startsWith("92") && number[2] === "0") number = `92${number.slice(3)}`;
  else if (number.startsWith("0") && number.length === 11) number = `92${number.slice(1)}`;
  else if (number.startsWith("3") && number.length === 10) number = `92${number}`;

  return number.length >= 8 && number.length <= 15 ? number : "";
}

export const WHATSAPP_NUMBER_HELP =
  "Add a valid WhatsApp number with country code, for example +92 300 1234567.";
