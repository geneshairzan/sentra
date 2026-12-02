"use client";

import { Plus, Boxes, ArrowRight, KeyRound, Copy, Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export type ServiceRow = {
  id: string;
  serviceId: string;
  ownerId?: string | null;
  ownerName?: string | null;
  ownerEmail?: string | null;
  name: string;
  description: string;
  isConfidential: boolean;
  redirectUris: string[];
  isActive: boolean;
  userCount: number;
  roleCount: number;
};

export function ServicesManager({
  initialServices,
  isAdmin = false,
}: {
  initialServices: ServiceRow[];
  isAdmin?: boolean;
}) {
  const [services, setServices] = useState<ServiceRow[]>(initialServices);
  const [showForm, setShowForm] = useState(false);
  const [serviceId, setServiceId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [redirectUrisText, setRedirectUrisText] = useState("http://127.0.0.1:41234/callback");
  const [isConfidential, setIsConfidential] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdSecret, setCreatedSecret] = useState<{ serviceId: string; secret: string } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  async function refreshList() {
    const res = await fetch("/api/admin/services");
    if (res.ok) {
      const data = (await res.json()) as { services: ServiceRow[] };
      setServices(data.services);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const redirectUris = redirectUrisText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const res = await fetch("/api/admin/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: serviceId.trim(),
        name: name.trim(),
        description: description.trim(),
        redirectUris,
        isConfidential,
      }),
    });

    const data = (await res.json()) as {
      error?: string;
      service?: ServiceRow;
      clientSecret?: string | null;
    };

    setSubmitting(false);
    if (!res.ok) {
      setError(data.error ?? "Failed to create Service");
      return;
    }

    if (data.clientSecret && data.service) {
      setCreatedSecret({ serviceId: data.service.serviceId, secret: data.clientSecret });
    }

    setServiceId("");
    setName("");
    setDescription("");
    setShowForm(false);
    await refreshList();
  }

  async function copySecret(secret: string) {
    await navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {isAdmin ? "Services" : "My Services"}
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {isAdmin
              ? "All Service realms across SENTRA. Each Service has its own Roles, Permissions, and "
              : "Services you own. Each Service is an isolated auth realm with its own Roles, Permissions, and "}
            <code className="text-zinc-800 dark:text-zinc-300">{"{auth_id}.{service_id}"}</code>{" "}
            subject namespace.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" /> New Service
        </button>
      </div>

      {createdSecret && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
                Save client secret for <code className="font-mono">{createdSecret.serviceId}</code>
              </p>
              <p className="mt-1 text-xs text-amber-800/80 dark:text-amber-200/80">
                This secret is shown only once. Store it securely in your backend env vars.
              </p>
              <code className="mt-2 inline-block rounded bg-zinc-900 px-3 py-1.5 font-mono text-xs text-amber-200 dark:bg-zinc-950 dark:text-amber-100">
                {createdSecret.secret}
              </code>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => copySecret(createdSecret.secret)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-2.5 py-1.5 text-xs text-amber-900 hover:bg-amber-500/20 dark:text-amber-100"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() => setCreatedSecret(null)}
                className="rounded-lg px-2.5 py-1.5 text-xs text-amber-900 hover:bg-amber-500/20 dark:text-amber-200"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/70"
        >
          <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
            Create Service Realm
          </h2>
          {error && (
            <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-200">
              {error}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Service ID (immutable slug / client_id)
              </label>
              <input
                required
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value.toLowerCase())}
                placeholder="my-rpg"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Display Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My RPG Game"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Description
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Redirect URIs (one per line — supports https://, localhost, or mygame://...)
            </label>
            <textarea
              required
              rows={3}
              value={redirectUrisText}
              onChange={(e) => setRedirectUrisText(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={isConfidential}
              onChange={(e) => setIsConfidential(e.target.checked)}
              className="rounded border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-950"
            />
            Generate a <code className="text-xs text-zinc-800 dark:text-zinc-200">client_secret</code>{" "}
            (confidential backend client; leave unchecked for PKCE public game clients)
          </label>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting ? "Creating..." : "Create Service"}
            </button>
          </div>
        </form>
      )}

      {services.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 p-12 text-center dark:border-zinc-800">
          <Boxes className="mx-auto mb-3 h-8 w-8 text-zinc-400 dark:text-zinc-600" />
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            No Services registered yet
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Create your first Service realm to start issuing scoped tokens and RBAC roles.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {services.map((svc) => (
            <Link
              key={svc.id}
              href={`/admin/services/${svc.id}`}
              className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-xs transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">{svc.name}</span>
                  <code className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {svc.serviceId}
                  </code>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      svc.isActive
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {svc.isActive ? "Active" : "Disabled"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    <KeyRound className="h-3 w-3" />
                    {svc.isConfidential ? "Confidential" : "Public PKCE"}
                  </span>
                </div>
                {svc.description && (
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">{svc.description}</p>
                )}
                <p className="text-xs text-zinc-500">
                  {svc.userCount} users · {svc.roleCount} roles · {svc.redirectUris.length} callback
                  URI(s)
                  {isAdmin && (
                    <>
                      {" · "}
                      Owner:{" "}
                      {svc.ownerName
                        ? `${svc.ownerName}${svc.ownerEmail ? ` (${svc.ownerEmail})` : ""}`
                        : "Unassigned"}
                    </>
                  )}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
