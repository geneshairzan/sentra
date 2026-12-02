"use client";

import { Check, Copy, ExternalLink, KeyRound, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

export type ApiTokenRow = {
  id: string;
  name: string;
  tokenPrefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

export function TokensManager({
  initialTokens,
  isAdmin = false,
}: {
  initialTokens: ApiTokenRow[];
  isAdmin?: boolean;
}) {
  const [tokens, setTokens] = useState<ApiTokenRow[]>(initialTokens);
  const [name, setName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("90");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function reload() {
    const res = await fetch("/api/admin/tokens");
    if (res.ok) {
      const json = (await res.json()) as { tokens: ApiTokenRow[] };
      setTokens(json.tokens);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);

    const days = expiresInDays === "never" ? null : Number(expiresInDays);
    const res = await fetch("/api/admin/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        expiresInDays: days,
      }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      error?: string;
      token?: string;
    };

    setCreating(false);
    if (!res.ok) {
      setError(json.error ?? "Failed to generate token.");
      return;
    }

    setGeneratedToken(json.token ?? null);
    setName("");
    await reload();
  }

  async function revokeToken(id: string) {
    await fetch(`/api/admin/tokens/${id}`, { method: "DELETE" });
    await reload();
  }

  async function copyToken() {
    if (!generatedToken) return;
    await navigator.clipboard.writeText(generatedToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            API Tokens
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Generate Bearer tokens (<code className="text-zinc-800 dark:text-zinc-300">snt_...</code>
            ){" "}
            {isAdmin
              ? "to call Admin APIs or authenticate in Swagger."
              : "to manage your owned Services via API or authenticate in Swagger."}
          </p>
        </div>

        <a
          href="/api/docs"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          Open Swagger (/api/docs) <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {generatedToken && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
                Copy your API Token now (shown once)
              </p>
              <p className="mt-1 text-xs text-amber-800/80 dark:text-amber-200/80">
                Use as <code className="font-mono">Authorization: Bearer &lt;token&gt;</code> or
                paste into <strong>Authorize</strong> on{" "}
                <code className="font-mono">/api/docs</code>.
              </p>
              <code className="mt-2 block overflow-x-auto rounded bg-zinc-900 px-3 py-2 font-mono text-xs text-amber-200 dark:bg-zinc-950 dark:text-amber-100">
                {generatedToken}
              </code>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copyToken}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-2.5 py-1.5 text-xs text-amber-900 hover:bg-amber-500/20 dark:text-amber-100"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() => setGeneratedToken(null)}
                className="rounded-lg px-2.5 py-1.5 text-xs text-amber-900 hover:bg-amber-500/20 dark:text-amber-200"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60"
      >
        {error && (
          <p className="w-full rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-200">
            {error}
          </p>
        )}

        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Token Name
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="swagger-testing or ci-automation"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Expiration
          </label>
          <select
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            <option value="7">7 days</option>
            <option value="30">30 days</option>
            <option value="90">90 days</option>
            <option value="365">1 year</option>
            <option value="never">Never</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          {creating ? "Generating..." : "Generate Token"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
        {tokens.length === 0 ? (
          <div className="p-8 text-center">
            <KeyRound className="mx-auto mb-2 h-7 w-7 text-zinc-400 dark:text-zinc-600" />
            <p className="text-sm text-zinc-500 dark:text-zinc-400">No API tokens created yet.</p>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Prefix</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Last Used</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
              {tokens.map((t) => {
                const isExpired = t.expiresAt && new Date(t.expiresAt) <= new Date();
                const isRevoked = Boolean(t.revokedAt);
                return (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                      {t.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                      {t.tokenPrefix}…
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          isRevoked
                            ? "bg-red-500/15 text-red-700 dark:text-red-300"
                            : isExpired
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {isRevoked ? "Revoked" : isExpired ? "Expired" : "Active"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-400">
                      {t.lastUsedAt ? new Date(t.lastUsedAt).toLocaleString() : "Never"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!isRevoked && (
                        <button
                          type="button"
                          onClick={() => revokeToken(t.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-300"
                        >
                          <Trash2 className="h-3 w-3" /> Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
