import { LogOut, ShieldAlert } from "lucide-react";
import { redirect } from "next/navigation";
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
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-8 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">SENTRA</h1>
            <p className="text-xs text-zinc-400">Signed-in session</p>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
          <p className="font-medium text-zinc-100">{user.name}</p>
          <p className="text-sm text-zinc-400">{user.email}</p>
          <p className="mt-1 font-mono text-xs text-zinc-500">auth_id: {user.id}</p>
        </div>

        <p className="mt-4 text-sm text-zinc-400">
          {user.isBanned
            ? "Your account has been disabled by an administrator."
            : "This account does not have Admin permissions to configure Services."}
        </p>

        <form action="/api/auth/logout" method="post" className="mt-6">
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 transition hover:bg-zinc-800"
          >
            <LogOut className="h-4 w-4" /> Sign out / Switch account
          </button>
        </form>
      </div>
    </main>
  );
}
