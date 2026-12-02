import { redirect } from "next/navigation";
import { SettingsManager } from "@/components/settings-manager";
import { getIssuerUrl } from "@/lib/env";
import { getGoogleSettingsSummary } from "@/lib/google-config";
import { getSmtpStatus } from "@/lib/mailer";
import { requireAdminUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const admin = await requireAdminUser();
  if (!admin) {
    redirect("/admin");
  }

  const [google, smtp] = await Promise.all([
    getGoogleSettingsSummary(),
    Promise.resolve(getSmtpStatus()),
  ]);
  const issuer = getIssuerUrl();

  return (
    <SettingsManager
      initialGoogle={google}
      smtp={smtp}
      redirectUri={`${issuer}/api/auth/google/callback`}
    />
  );
}
