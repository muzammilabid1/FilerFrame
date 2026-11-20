import { createHmac } from "node:crypto";
import { createTransport } from "nodemailer";

export function normalizeSmtpPassword(value: string | undefined) {
  return value?.replace(/\s/g, "") || "";
}

export function hashVerificationCode(userId: string, code: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not configured");
  return createHmac("sha256", secret).update(`${userId}:${code}`).digest("hex");
}

export async function sendAuthEmail(to: string, subject: string, text: string, html: string) {
  const user = process.env.SMTP_USER?.trim();
  const pass = normalizeSmtpPassword(process.env.SMTP_PASS);
  const sender = process.env.AUTH_EMAIL_FROM || user;
  if (!user || !pass || !sender) return false;

  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
    auth: { user, pass },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
  try {
    await transporter.sendMail({ from: sender, to, subject, text, html });
  } catch (error) {
    const mailError = error as { code?: unknown; responseCode?: unknown; command?: unknown };
    console.error("SMTP email send failed", {
      code: typeof mailError.code === "string" ? mailError.code : "unknown",
      responseCode: typeof mailError.responseCode === "number" ? mailError.responseCode : undefined,
      command: typeof mailError.command === "string" ? mailError.command : undefined,
    });
    throw error;
  }
  return true;
}
