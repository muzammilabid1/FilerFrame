type BrandedEmailOptions = {
  title: string;
  message: string;
  code?: string;
  actionLabel?: string;
  actionUrl?: string;
  note: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

export function buildBrandedEmail({
  title,
  message,
  code,
  actionLabel,
  actionUrl,
  note,
}: BrandedEmailOptions) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const safeNote = escapeHtml(note);
  const safeCode = code ? escapeHtml(code) : "";
  const safeActionLabel = actionLabel ? escapeHtml(actionLabel) : "";
  const safeActionUrl = actionUrl ? escapeHtml(actionUrl) : "";
  const text = [
    "FilerFrame - secure tax practice workspace",
    title,
    message,
    code ? `Your code: ${code}` : "",
    actionLabel && actionUrl ? `${actionLabel}: ${actionUrl}` : "",
    note,
    "If you did not request this, you can ignore this email.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const codeMarkup = code
    ? `<tr><td align="center" style="padding:8px 0 22px"><div style="display:inline-block;background:#eff6ff;border:1px solid #dbeafe;border-radius:10px;color:#17356b;font-family:Arial,sans-serif;font-size:30px;font-weight:700;letter-spacing:9px;padding:14px 20px">${safeCode}</div></td></tr>`
    : "";
  const actionMarkup =
    actionLabel && actionUrl
      ? `<tr><td align="center" style="padding:8px 0 22px"><a href="${safeActionUrl}" style="background:#1d4ed8;border-radius:8px;color:#ffffff;display:inline-block;font-family:Arial,sans-serif;font-size:15px;font-weight:700;padding:13px 22px;text-decoration:none">${safeActionLabel}</a></td></tr><tr><td style="color:#64748b;font-family:Arial,sans-serif;font-size:12px;line-height:20px;word-break:break-all;padding:0 0 20px">If the button does not work, copy this link:<br>${safeActionUrl}</td></tr>`
      : "";

  const html = `<!doctype html>
<html>
  <body style="margin:0;background:#f1f5f9;padding:28px 12px">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0">${safeTitle} - FilerFrame account security</div>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden">
      <tr>
        <td style="background:#17356b;padding:22px 28px;color:#ffffff;font-family:Arial,sans-serif">
          <div style="font-size:20px;font-weight:700;letter-spacing:.2px">FilerFrame</div>
          <div style="font-size:12px;color:#dbeafe;margin-top:5px">Secure tax practice workspace</div>
        </td>
      </tr>
      <tr>
        <td style="padding:30px 28px 12px;font-family:Arial,sans-serif;color:#0f172a">
          <h1 style="font-size:22px;line-height:30px;margin:0 0 14px;color:#14284c">${safeTitle}</h1>
          <p style="font-size:15px;line-height:24px;color:#475569;margin:0 0 18px">${safeMessage}</p>
        </td>
      </tr>
      ${codeMarkup}
      ${actionMarkup}
      <tr>
        <td style="padding:0 28px 28px;font-family:Arial,sans-serif">
          <div style="border-top:1px solid #e2e8f0;padding-top:18px;color:#64748b;font-size:12px;line-height:19px">
            ${safeNote}<br><br>If you did not request this, you can ignore this email.
          </div>
        </td>
      </tr>
    </table>
    <div style="max-width:600px;margin:14px auto 0;text-align:center;color:#94a3b8;font:11px/18px Arial,sans-serif">
      FilerFrame | Private client and case management
    </div>
  </body>
</html>`;
  return { text, html };
}
