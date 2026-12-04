import nodemailer from "nodemailer";
import { renderEmailVerificationEmail } from "./email-templates";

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
  issuerUrl: string;
}): Promise<boolean> {
  const email = renderEmailVerificationEmail({
    serviceName: "SENTRA",
    recipientName: args.name,
    verifyUrl: args.verifyUrl,
    expiresInHours: 24,
    issuerUrl: args.issuerUrl,
  });
  return sendMail({ to: args.to, ...email });
}
