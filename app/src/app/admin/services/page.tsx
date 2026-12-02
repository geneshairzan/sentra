import { redirect } from "next/navigation";
import { ServicesManager } from "@/components/services-manager";
import { listServicesForUser } from "@/lib/services-query";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const currentUser = await getCurrentSessionUser();
  if (!currentUser || currentUser.isBanned) {
    redirect("/login?return_to=%2Fadmin%2Fservices");
  }

  const list = await listServicesForUser(currentUser);

  return <ServicesManager initialServices={list} isAdmin={currentUser.isAdmin} />;
}
