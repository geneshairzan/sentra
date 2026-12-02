import { redirect } from "next/navigation";
import { SetupAdminForm } from "@/components/setup-admin-form";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminSetupPage() {
  const user = await getCurrentSessionUser();
  if (!user || !user.isAdmin || user.isBanned) {
    redirect("/login?return_to=%2Fadmin");
  }

  if (!user.isDefaultBootstrap) {
    redirect("/admin");
  }

  return <SetupAdminForm defaultUsername={user.username ?? "admin"} />;
}
