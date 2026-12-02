import {
  BookOpen,
  Boxes,
  FileCode2,
  Key,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentSessionUser();
  if (!user) {
    redirect("/login?return_to=%2Fadmin");
  }

  if (user.isBanned || !user.isAdmin) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-400" />
          <h1 className="text-lg font-semibold">Admin Access Required</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Signed in as <span className="text-zinc-200">{user.email}</span>, which does not have
            Admin privileges.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-800"
            >
              Home
            </Link>
            <form action="/api/auth/logout" method="post">
              <button
                type="submit"
                className="rounded-lg bg-zinc-800 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-700"
              >
                Switch account
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-zinc-800 bg-zinc-900/50 p-4 md:w-64 md:border-r md:border-b-0">
        <div>
          <Link href="/admin" className="mb-6 flex items-center gap-2.5 px-2 py-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">SENTRA</p>
              <p className="text-[11px] text-zinc-400">Auth & RBAC Console</p>
            </div>
          </Link>

          <nav className="space-y-1 text-sm">
            <Link
              href="/admin"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            >
              <LayoutDashboard className="h-4 w-4 text-zinc-400" />
              Overview
            </Link>
            <Link
              href="/admin/services"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            >
              <Boxes className="h-4 w-4 text-zinc-400" />
              Services
            </Link>
            <Link
              href="/admin/users"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            >
              <Users className="h-4 w-4 text-zinc-400" />
              Users
            </Link>
            <Link
              href="/admin/settings"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            >
              <Settings className="h-4 w-4 text-zinc-400" />
              Settings
            </Link>
            <Link
              href="/admin/tokens"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            >
              <Key className="h-4 w-4 text-zinc-400" />
              API Tokens
            </Link>

            <div className="my-3 border-t border-zinc-800/80 pt-3">
              <a
                href="/api/docs"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
              >
                <FileCode2 className="h-4 w-4 text-zinc-500" />
                API Docs (Swagger)
              </a>
              <a
                href="/docs"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
              >
                <BookOpen className="h-4 w-4 text-zinc-500" />
                Docs (MkDocs)
              </a>
            </div>
          </nav>
        </div>

        <div className="mt-6 border-t border-zinc-800 pt-4">
          <div className="mb-3 px-2">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-zinc-400">{user.email}</p>
          </div>
          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </form>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6 md:p-8">
        {user.isDefaultBootstrap && (
          <div className="mx-auto mb-6 flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            <span>
              Default bootstrap account <code className="font-mono">{user.username ?? "admin"}</code>{" "}
              is still active. Create a new Admin account to disable it.
            </span>
            <Link
              href="/admin/setup"
              className="rounded-lg bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-100 hover:bg-amber-500/30"
            >
              Replace Default Admin
            </Link>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
