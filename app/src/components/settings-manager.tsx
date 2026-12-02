"use client";

import { Check, Copy, Mail, Shield } from "lucide-react";
import { useState } from "react";

type GoogleSummary = {
  googleEnabled: boolean;
  googleClientId: string;
  hasStoredSecret: boolean;
  envFallbackAvailable: boolean;
};

type SmtpSummary = {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  from: string;
  requireEmailVerification: boolean;
};

export function SettingsManager({
  initialGoogle,
  smtp,
  redirectUri,
}: {
  initialGoogle: GoogleSummary;
  smtp: SmtpSummary;
  redirectUri: string;
}) {
  const [googleEnabled, setGoogleEnabled] = useState(initialGoogle.googleEnabled);
  const [googleClientId, setGoogleClientId] = useState(initialGoogle.googleClientId);
  const [googleClientSecret, setGoogleClientSecret] = useState("");
  const [hasStoredSecret, setHasStoredSecret] = useState(initialGoogle.hasStoredSecret);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function saveGoogle(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setStatus(null);

    const res = await fetch("/api/admin/settings/google", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        googleEnabled,
        googleClientId: googleClientId.trim(),
        googleClientSecret: googleClientSecret.trim(),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      google?: GoogleSummary;
    };

    setSaving(false);
    if (!res.ok) {
      setError(data.error ?? "Failed to save Google SSO settings.");
      return;
    }

    if (data.google) {
      setHasStoredSecret(data.google.hasStoredSecret);
      setGoogleClientId(data.google.googleClientId);
    }
    setGoogleClientSecret("");
    setStatus("Google SSO settings saved (secret stored encrypted in PostgreSQL).");
  }

  async function copyUri() {
    await navigator.clipboard.writeText(redirectUri);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Configure Google SSO credentials in PostgreSQL and inspect SMTP configuration.
        </p>
      </div>

      <form
        onSubmit={saveGoogle}
        className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
                Google SSO Provider
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Credentials are encrypted at rest in PostgreSQL using AES-256-GCM.
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
            <input
              type="checkbox"
              checked={googleEnabled}
              onChange={(e) => setGoogleEnabled(e.target.checked)}
            />
            Enabled
          </label>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/70">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                Authorized Redirect URI (copy into Google Cloud Console)
              </p>
              <code className="mt-1 block font-mono text-xs text-zinc-800 dark:text-zinc-200">
                {redirectUri}
              </code>
            </div>
            <button
              type="button"
              onClick={copyUri}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2.5 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-200">
            {error}
          </div>
        )}
        {status && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-700 dark:text-emerald-200">
            {status}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Google Client ID
            </label>
            <input
              value={googleClientId}
              onChange={(e) => setGoogleClientId(e.target.value)}
              placeholder="123456.apps.googleusercontent.com"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Google Client Secret{" "}
              {hasStoredSecret && (
                <span className="text-emerald-600 dark:text-emerald-400">(stored in DB)</span>
              )}
            </label>
            <input
              type="password"
              value={googleClientSecret}
              onChange={(e) => setGoogleClientSecret(e.target.value)}
              placeholder={
                hasStoredSecret ? "Leave blank to keep stored secret" : "GOCSPX-..."
              }
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <p className="text-xs text-zinc-500">
            {initialGoogle.envFallbackAvailable
              ? "Env fallback (GOOGLE_CLIENT_ID/SECRET) is also present."
              : "No env fallback set — managed from DB."}
          </p>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Google SSO"}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            <Mail className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
              SMTP Email Configuration (env)
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Configured via <code className="text-zinc-800 dark:text-zinc-300">SMTP_*</code> and{" "}
              <code className="text-zinc-800 dark:text-zinc-300">REQUIRE_EMAIL_VERIFICATION</code>{" "}
              environment variables.
            </p>
          </div>
        </div>

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/70">
            <dt className="text-xs text-zinc-500">SMTP Status</dt>
            <dd className="mt-0.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
              {smtp.configured ? `Configured (${smtp.host}:${smtp.port})` : "Not configured"}
            </dd>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/70">
            <dt className="text-xs text-zinc-500">Email Verification on Signup</dt>
            <dd className="mt-0.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
              {smtp.requireEmailVerification ? "Required (sends verification link)" : "Optional / Off"}
            </dd>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/70 sm:col-span-2">
            <dt className="text-xs text-zinc-500">From Address</dt>
            <dd className="mt-0.5 font-mono text-xs text-zinc-800 dark:text-zinc-200">
              {smtp.from}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
