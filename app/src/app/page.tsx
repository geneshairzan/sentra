import { LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { SentraLogo } from "@/components/sentra-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentSessionUser();

  if (!user) {
    redirect("/login?return_to=%2Fadmin");
  }

  if (user.isAdmin && !user.isBanned) {
    redirect("/admin");
  }

  return (
    <div className="relative min-h-screen">
      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle />
      </div>

      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
        <div className="rounded-2xl border border-zinc-200 bg-white/90 p-8 shadow-2xl shadow-zinc-200/60 dark:border-zinc-800 dark:bg-zinc-900/80 dark:shadow-black/40">
          <div className="mb-5 flex items-center gap-3">
            <SentraLogo size={40} showWordmark subtitle="Signed-in session" />
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            <p className="font-medium text-zinc-900 dark:text-zinc-100">{user.name}</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{user.email}</p>
            <p className="mt-1 font-mono text-xs text-zinc-500">auth_id: {user.id}</p>
          </div>

          <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
            {user.isBanned
              ? "Your account has been disabled by an administrator."
              : "This account does not have Admin permissions to configure Services."}
          </p>

          <form action="/api/auth/logout" method="post" className="mt-6">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-300 px-4 py-2 text-sm text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <LogOut className="h-4 w-4" /> Sign out / Switch account
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
