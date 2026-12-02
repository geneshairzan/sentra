import nodemailer from "nodemailer";

export type SmtpStatus = {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  from: string;
  requireEmailVerification: boolean;
};

export function getSmtpStatus(): SmtpStatus {
  const host = process.env.SMTP_HOST?.trim() ?? "";
  const port = Number(process.env.SMTP_PORT?.trim() || "587");
  const secure = process.env.SMTP_SECURE?.trim() === "true";
  const from = process.env.SMTP_FROM?.trim() || "SENTRA <no-reply@sentra.local>";
  const requireEmailVerification =
    process.env.REQUIRE_EMAIL_VERIFICATION?.trim() === "true" && Boolean(host);

  return {
    configured: Boolean(host),
    host,
    port: Number.isFinite(port) ? port : 587,
    secure,
    from,
    requireEmailVerification,
  };
}

export async function sendMail(args: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<boolean> {
  const status = getSmtpStatus();
  if (!status.configured) {
    return false;
  }

  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  const transporter = nodemailer.createTransport({
    host: status.host,
    port: status.port,
    secure: status.secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
  });

  await transporter.sendMail({
    from: status.from,
    to: args.to,
    subject: args.subject,
    text: args.text,
    html: args.html,
  });

  return true;
}

export async function sendVerificationEmail(args: {
  to: string;
  name: string;
  verifyUrl: string;
}): Promise<boolean> {
  return sendMail({
    to: args.to,
    subject: "Verify your SENTRA account",
    text: `Hi ${args.name},\n\nVerify your SENTRA account by visiting:\n${args.verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `
      <div style="font-family:sans-serif;line-height:1.5;color:#111">
        <h2>Verify your SENTRA account</h2>
        <p>Hi ${args.name},</p>
        <p>Click the button below to verify your email address:</p>
        <p><a href="${args.verifyUrl}" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#fff;text-decoration:none;border-radius:8px;font-weight:600">Verify Email</a></p>
        <p style="font-size:12px;color:#555">Or copy this URL: ${args.verifyUrl}</p>
      </div>
    `,
  });
}
