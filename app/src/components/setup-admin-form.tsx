"use client";

import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function SetupAdminForm({ defaultUsername }: { defaultUsername: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const res = await fetch("/api/admin/bootstrap-replace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: username.trim().toLowerCase(),
        name: name.trim(),
        email: email.trim(),
        password,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      redirectTo?: string;
    };

    setSubmitting(false);
    if (!res.ok) {
      setError(data.error ?? "Failed to replace default admin.");
      return;
    }

    router.push(data.redirectTo || "/admin");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-lg py-6">
      <div className="rounded-2xl border border-amber-500/30 bg-white p-8 shadow-xl dark:bg-zinc-900/80">
        <div className="mb-5 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Create Permanent Admin Account
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              You signed in with the bootstrap{" "}
              <code className="rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-zinc-800 dark:text-amber-200">
                {defaultUsername}
              </code>{" "}
              account. Create your real Admin account below — SENTRA will automatically disable{" "}
              <code className="text-zinc-800 dark:text-zinc-300">{defaultUsername}</code> and switch
              your session.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-200">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="setup-username"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                New Username
              </label>
              <input
                id="setup-username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="genesha"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 font-mono text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div>
              <label
                htmlFor="setup-name"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                Display Name
              </label>
              <input
                id="setup-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Genesha"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="setup-email"
              className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Email (optional — defaults to {"{username}@sentra.local"})
            </label>
            <input
              id="setup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div>
            <label
              htmlFor="setup-password"
              className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Password (min 6 characters)
            </label>
            <input
              id="setup-password"
              type="password"
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Choose a strong password"
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href="/admin?skip=1"
              className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
            >
              Skip for now
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting
                ? "Creating & disabling default..."
                : `Create Admin & Disable "${defaultUsername}"`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
