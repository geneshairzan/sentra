/**
 * Fixed email templates owned by SENTRA.
 * Callers supply only validated values; subject, layout and wording are never caller-controlled.
 * Every template carries the "Powered by SENTRA" footer.
 */

export type RenderedEmail = {
  subject: string;
  text: string;
  html: string;
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function poweredByText(issuerUrl: string): string {
  return `\n\n--\nPowered by SENTRA (${issuerUrl})`;
}

function layout(args: { title: string; bodyHtml: string; issuerUrl: string }): string {
  const issuer = escapeHtml(args.issuerUrl);
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f4f4f7">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:32px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.5;color:#111827">
            <tr>
              <td style="padding:28px 32px 8px">
                <h2 style="margin:0 0 12px;font-size:20px">${escapeHtml(args.title)}</h2>
                ${args.bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 24px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280">
                Powered by <a href="${issuer}" style="color:#4f46e5;text-decoration:none;font-weight:600">SENTRA</a>
              </td>
            </tr>
          </table>
          <p style="margin:16px 0 0;font-family:sans-serif;font-size:11px;color:#9ca3af">
            If you did not request this email, you can safely ignore it.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function renderOtpEmail(args: {
  serviceName: string;
  code: string;
  expiresInMinutes: number;
  issuerUrl: string;
}): RenderedEmail {
  const service = escapeHtml(args.serviceName);
  const code = escapeHtml(args.code);
  const minutes = args.expiresInMinutes;

  return {
    subject: `Your ${args.serviceName} verification code`,
    text:
      `Your ${args.serviceName} verification code is: ${args.code}\n\n` +
      `This code expires in ${minutes} minute${minutes === 1 ? "" : "s"}. Do not share it with anyone.` +
      poweredByText(args.issuerUrl),
    html: layout({
      title: `${args.serviceName} verification code`,
      issuerUrl: args.issuerUrl,
      bodyHtml: `
        <p style="margin:0 0 16px">Use the code below to continue with <strong>${service}</strong>:</p>
        <p style="margin:0 0 16px;padding:14px 0;text-align:center;background:#f3f4f6;border-radius:8px;font-family:SFMono-Regular,Menlo,Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:8px">${code}</p>
        <p style="margin:0 0 8px;font-size:13px;color:#4b5563">This code expires in ${minutes} minute${minutes === 1 ? "" : "s"}. Do not share it with anyone.</p>
      `,
    }),
  };
}

export function renderEmailVerificationEmail(args: {
  serviceName: string;
  recipientName?: string;
  verifyUrl: string;
  expiresInHours: number;
  issuerUrl: string;
}): RenderedEmail {
  const service = escapeHtml(args.serviceName);
  const url = escapeHtml(args.verifyUrl);
  const hours = args.expiresInHours;
  const greetingText = args.recipientName ? `Hi ${args.recipientName},\n\n` : "";
  const greetingHtml = args.recipientName
    ? `<p style="margin:0 0 12px">Hi ${escapeHtml(args.recipientName)},</p>`
    : "";

  return {
    subject: `Verify your email for ${args.serviceName}`,
    text:
      greetingText +
      `Confirm your email address for ${args.serviceName} by visiting:\n${args.verifyUrl}\n\n` +
      `This link expires in ${hours} hour${hours === 1 ? "" : "s"}.` +
      poweredByText(args.issuerUrl),
    html: layout({
      title: "Verify your email address",
      issuerUrl: args.issuerUrl,
      bodyHtml: `
        ${greetingHtml}
        <p style="margin:0 0 16px">Confirm your email address for <strong>${service}</strong>:</p>
        <p style="margin:0 0 16px"><a href="${url}" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Verify Email</a></p>
        <p style="margin:0 0 8px;font-size:13px;color:#4b5563">This link expires in ${hours} hour${hours === 1 ? "" : "s"}.</p>
        <p style="margin:0 0 8px;font-size:12px;color:#6b7280;word-break:break-all">Or copy this URL: ${url}</p>
      `,
    }),
  };
}
