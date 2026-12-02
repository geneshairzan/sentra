import {
  BookOpen,
  Boxes,
  FileCode2,
  Key,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SentraLogo } from "@/components/sentra-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentSessionUser();
  if (!user) {
    redirect("/login?return_to=%2Fadmin");
  }

  if (user.isBanned) {
    return (
      <div className="relative min-h-screen">
        <div className="fixed top-5 right-5 z-20">
          <ThemeToggle />
        </div>
        <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
          <div className="rounded-2xl border border-zinc-200 bg-white/90 p-8 text-center shadow-xl dark:border-zinc-800 dark:bg-zinc-900/70">
            <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-500 dark:text-amber-400" />
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Account Disabled
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Signed in as{" "}
              <span className="font-medium text-zinc-900 dark:text-zinc-200">{user.email}</span>,
              which has been disabled by an administrator.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/"
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Home
              </Link>
              <form action="/api/auth/logout" method="post">
                <button
                  type="submit"
                  className="rounded-lg bg-zinc-200 px-4 py-2 text-sm text-zinc-800 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Switch account
                </button>
              </form>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50 md:w-64 md:border-r md:border-b-0">
        <div>
          <div className="mb-6 flex items-center justify-between gap-2 px-1 py-1">
            <Link href="/admin" className="flex items-center">
              <SentraLogo size={34} showWordmark subtitle="Auth & RBAC Console" />
            </Link>
            <ThemeToggle className="md:hidden" />
          </div>

          <nav className="space-y-1 text-sm">
            <Link
              href="/admin"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <LayoutDashboard className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              Overview
            </Link>
            <Link
              href="/admin/services"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <Boxes className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              Services
            </Link>
            {user.isAdmin && (
              <>
                <Link
                  href="/admin/users"
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                >
                  <Users className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                  Users
                </Link>
                <Link
                  href="/admin/settings"
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                >
                  <Settings className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                  Settings
                </Link>
              </>
            )}
            <Link
              href="/admin/tokens"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <Key className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              API Tokens
            </Link>

            <div className="my-3 border-t border-zinc-200 pt-3 dark:border-zinc-800/80">
              <a
                href="/api/docs"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <FileCode2 className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                API Docs
              </a>
              <a
                href="/docs"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <BookOpen className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                Docs
              </a>
            </div>
          </nav>
        </div>

        <div className="mt-6 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <div className="mb-3 flex items-center justify-between gap-2 px-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {user.name}
                </p>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    user.isAdmin
                      ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                      : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  {user.isAdmin ? "Admin" : "User"}
                </span>
              </div>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{user.email}</p>
            </div>
            <ThemeToggle variant="pill" className="hidden md:inline-flex" />
          </div>
          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </form>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6 md:p-8">
        {user.isDefaultBootstrap && (
          <div className="mx-auto mb-6 flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
            <span>
              Default bootstrap account <code className="font-mono">{user.username ?? "admin"}</code>{" "}
              is still active. Create a new Admin account to disable it.
            </span>
            <Link
              href="/admin/setup"
              className="rounded-lg bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-500/30 dark:text-amber-100"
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
