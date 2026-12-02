"use client";

import { ArrowLeft, Check, Copy, Plus, RefreshCw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export type ServiceDetailData = {
  service: {
    id: string;
    serviceId: string;
    ownerId?: string | null;
    ownerName?: string | null;
    ownerEmail?: string | null;
    name: string;
    description: string;
    redirectUris: string[];
    isActive: boolean;
    isConfidential: boolean;
  };
  roles: Array<{
    id: string;
    name: string;
    description: string;
    isDefault: boolean;
    permissionIds: string[];
  }>;
  permissions: Array<{
    id: string;
    name: string;
    description: string;
  }>;
  members: Array<{
    userId: string;
    email: string;
    name: string;
    isUserBanned: boolean;
    isServiceBanned: boolean;
    scopedSub: string;
    roleIds: string[];
  }>;
  issuer: string;
};

export type OwnerOption = {
  id: string;
  name: string;
  email: string;
};

export function ServiceDetail({
  initial,
  isAdmin = false,
  availableOwners = [],
}: {
  initial: ServiceDetailData;
  isAdmin?: boolean;
  availableOwners?: OwnerOption[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"settings" | "rbac" | "members">("settings");
  const [data, setData] = useState<ServiceDetailData>(initial);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Settings form
  const [name, setName] = useState(initial.service.name);
  const [description, setDescription] = useState(initial.service.description);
  const [redirectUrisText, setRedirectUrisText] = useState(
    initial.service.redirectUris.join("\n"),
  );
  const [isActive, setIsActive] = useState(initial.service.isActive);
  const [ownerId, setOwnerId] = useState(initial.service.ownerId ?? "");
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // RBAC forms
  const [permName, setPermName] = useState("");
  const [permDesc, setPermDesc] = useState("");
  const [roleName, setRoleName] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [roleDefault, setRoleDefault] = useState(false);

  async function reloadData() {
    const res = await fetch(`/api/admin/services/${data.service.id}`);
    if (res.ok) {
      const json = (await res.json()) as Omit<ServiceDetailData, "issuer">;
      setData({ ...json, issuer: data.issuer });
      setName(json.service.name);
      setDescription(json.service.description);
      setRedirectUrisText(json.service.redirectUris.join("\n"));
      setIsActive(json.service.isActive);
      setOwnerId(json.service.ownerId ?? "");
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const redirectUris = redirectUrisText
      .split("\n")
      .map((u) => u.trim())
      .filter(Boolean);

    const res = await fetch(`/api/admin/services/${data.service.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        redirectUris,
        isActive,
        ...(isAdmin ? { ownerId: ownerId || null } : {}),
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(json.error ?? "Update failed");
      return;
    }
    setStatusMsg("Service settings saved.");
    await reloadData();
  }

  async function handleSecretAction(action: "rotate" | "make_public") {
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await fetch(`/api/admin/services/${data.service.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secretAction: action }),
    });
    const json = (await res.json()) as { error?: string; clientSecret?: string | null };
    if (!res.ok) {
      setErrorMsg(json.error ?? "Failed to update secret");
      return;
    }
    if (json.clientSecret) {
      setNewSecret(json.clientSecret);
    } else {
      setNewSecret(null);
      setStatusMsg("Service switched to Public PKCE client (no secret).");
    }
    await reloadData();
  }

  async function deleteService() {
    if (!window.confirm(`Delete Service "${data.service.name}"? This cannot be undone.`)) {
      return;
    }
    const res = await fetch(`/api/admin/services/${data.service.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/admin/services");
      router.refresh();
    }
  }

  async function createPermission(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch(`/api/admin/services/${data.service.id}/permissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: permName.trim(), description: permDesc.trim() }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(json.error ?? "Failed to create permission");
      return;
    }
    setPermName("");
    setPermDesc("");
    await reloadData();
  }

  async function deletePermission(permId: string) {
    await fetch(`/api/admin/services/${data.service.id}/permissions/${permId}`, {
      method: "DELETE",
    });
    await reloadData();
  }

  async function createRole(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch(`/api/admin/services/${data.service.id}/roles`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: roleName.trim(),
        description: roleDesc.trim(),
        isDefault: roleDefault,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(json.error ?? "Failed to create role");
      return;
    }
    setRoleName("");
    setRoleDesc("");
    setRoleDefault(false);
    await reloadData();
  }

  async function toggleRolePermission(roleId: string, permissionId: string, currentlyHas: boolean) {
    const role = data.roles.find((r) => r.id === roleId);
    if (!role) return;
    const nextIds = currentlyHas
      ? role.permissionIds.filter((id) => id !== permissionId)
      : [...role.permissionIds, permissionId];

    await fetch(`/api/admin/services/${data.service.id}/roles/${roleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ permissionIds: nextIds }),
    });
    await reloadData();
  }

  async function toggleRoleDefault(roleId: string, current: boolean) {
    await fetch(`/api/admin/services/${data.service.id}/roles/${roleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: !current }),
    });
    await reloadData();
  }

  async function deleteRole(roleId: string) {
    await fetch(`/api/admin/services/${data.service.id}/roles/${roleId}`, {
      method: "DELETE",
    });
    await reloadData();
  }

  async function toggleMemberBan(userId: string, current: boolean) {
    await fetch(`/api/admin/users/${userId}/services/${data.service.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isBanned: !current }),
    });
    await reloadData();
  }

  async function toggleMemberRole(userId: string, roleId: string, currentlyHas: boolean) {
    const member = data.members.find((m) => m.userId === userId);
    if (!member) return;
    const nextRoleIds = currentlyHas
      ? member.roleIds.filter((id) => id !== roleId)
      : [...member.roleIds, roleId];

    await fetch(`/api/admin/users/${userId}/services/${data.service.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleIds: nextRoleIds }),
    });
    await reloadData();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/admin/services"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Services
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                {data.service.name}
              </h1>
              <code className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {data.service.serviceId}
              </code>
            </div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Scoped subject format:{" "}
              <code className="text-zinc-800 dark:text-zinc-200">{`{auth_id}.${data.service.serviceId}`}</code>
            </p>
          </div>
          <button
            type="button"
            onClick={deleteService}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-600 hover:bg-red-500/10 dark:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete Service
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-zinc-200 pb-2 text-sm dark:border-zinc-800">
        {(
          [
            ["settings", "Settings & Integration"],
            ["rbac", `Roles & Permissions (${data.roles.length})`],
            ["members", `Members (${data.members.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-3.5 py-1.5 font-medium transition ${
              tab === key
                ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-700 dark:text-red-200">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      {newSecret && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
                New Client Secret (shown once)
              </p>
              <code className="mt-2 inline-block rounded bg-zinc-900 px-3 py-1.5 font-mono text-xs text-amber-200 dark:bg-zinc-950 dark:text-amber-100">
                {newSecret}
              </code>
            </div>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(newSecret);
                setCopiedSecret(true);
                setTimeout(() => setCopiedSecret(false), 1500);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-2.5 py-1.5 text-xs text-amber-900 dark:text-amber-100"
            >
              {copiedSecret ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedSecret ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={saveSettings}
            className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60"
          >
            <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
              Realm Configuration
            </h2>
            <div>
              <label className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">
                Display Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">
                Description
              </label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">
                Redirect URIs (one per line)
              </label>
              <textarea
                required
                rows={4}
                value={redirectUrisText}
                onChange={(e) => setRedirectUrisText(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            {isAdmin && availableOwners.length > 0 && (
              <div>
                <label className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">
                  Service Owner
                </label>
                <select
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  <option value="">Unassigned (Admins only)</option>
                  {availableOwners.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Service is active (accepts logins & token refreshes)
            </label>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Save Changes
            </button>
          </form>

          <div className="space-y-6">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
              <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
                Client Credentials Mode
              </h2>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Current mode:{" "}
                <strong className="text-zinc-900 dark:text-zinc-200">
                  {data.service.isConfidential
                    ? "Confidential (client_secret + PKCE)"
                    : "Public Client (PKCE only)"}
                </strong>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSecretAction("rotate")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {data.service.isConfidential ? "Rotate Secret" : "Generate Client Secret"}
                </button>
                {data.service.isConfidential && (
                  <button
                    type="button"
                    onClick={() => handleSecretAction("make_public")}
                    className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    Switch to Public PKCE
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
              <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
                Game Integration Snippet
              </h2>
              <pre className="mt-3 overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
{`GET ${data.issuer}/oauth/authorize
  ?response_type=code
  &client_id=${data.service.serviceId}
  &redirect_uri=${data.service.redirectUris[0] ?? "mygame://auth/callback"}
  &scope=openid%20profile%20email
  &code_challenge=<S256_CHALLENGE>
  &code_challenge_method=S256
  &state=<RANDOM_STATE>`}
              </pre>
            </div>
          </div>
        </div>
      )}

      {tab === "rbac" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
            <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">Permissions</h2>
            <form onSubmit={createPermission} className="space-y-2.5">
              <input
                required
                value={permName}
                onChange={(e) => setPermName(e.target.value.toLowerCase())}
                placeholder="e.g. match:join or chat:ban"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <input
                value={permDesc}
                onChange={(e) => setPermDesc(e.target.value)}
                placeholder="Optional description"
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add Permission
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {data.permissions.length === 0 ? (
                <p className="text-xs text-zinc-500">No permissions defined yet.</p>
              ) : (
                data.permissions.map((perm) => (
                  <div
                    key={perm.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/70"
                  >
                    <div>
                      <p className="font-mono text-xs text-zinc-800 dark:text-zinc-200">
                        {perm.name}
                      </p>
                      {perm.description && (
                        <p className="text-[11px] text-zinc-500">{perm.description}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deletePermission(perm.id)}
                      className="text-zinc-400 hover:text-red-500 dark:text-zinc-500 dark:hover:text-red-400"
                      aria-label={`Delete permission ${perm.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60 lg:col-span-2">
            <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">Roles</h2>
            <form onSubmit={createRole} className="grid gap-2.5 sm:grid-cols-3">
              <input
                required
                value={roleName}
                onChange={(e) => setRoleName(e.target.value.toLowerCase())}
                placeholder="Role name (e.g. moderator)"
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 font-mono text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <input
                value={roleDesc}
                onChange={(e) => setRoleDesc(e.target.value)}
                placeholder="Description"
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={roleDefault}
                    onChange={(e) => setRoleDefault(e.target.checked)}
                  />
                  Default
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Role
                </button>
              </div>
            </form>

            <div className="space-y-3 pt-2">
              {data.roles.map((role) => (
                <div
                  key={role.id}
                  className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/70"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {role.name}
                      </span>
                      {role.isDefault && (
                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
                          Auto-assigned on first login
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                        <input
                          type="checkbox"
                          checked={role.isDefault}
                          onChange={() => toggleRoleDefault(role.id, role.isDefault)}
                        />
                        Default
                      </label>
                      <button
                        type="button"
                        onClick={() => deleteRole(role.id)}
                        className="text-zinc-400 hover:text-red-500 dark:text-zinc-500 dark:hover:text-red-400"
                        aria-label={`Delete role ${role.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {role.description && (
                    <p className="mt-1 text-xs text-zinc-500">{role.description}</p>
                  )}

                  {data.permissions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {data.permissions.map((perm) => {
                        const checked = role.permissionIds.includes(perm.id);
                        return (
                          <button
                            key={perm.id}
                            type="button"
                            onClick={() => toggleRolePermission(role.id, perm.id, checked)}
                            className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition ${
                              checked
                                ? "border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200"
                                : "border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700"
                            }`}
                          >
                            {checked ? "✓ " : "+ "}
                            {perm.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "members" && (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
          {data.members.length === 0 ? (
            <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No Users have signed into this Service yet.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Scoped Subject (`sub`)</th>
                  <th className="px-4 py-3 font-medium">Roles</th>
                  <th className="px-4 py-3 font-medium text-right">Service Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                {data.members.map((member) => (
                  <tr key={member.userId}>
                    <td className="px-4 py-3">
                      {isAdmin ? (
                        <Link
                          href={`/admin/users/${member.userId}`}
                          className="font-medium text-zinc-900 hover:text-indigo-600 dark:text-zinc-100 dark:hover:text-indigo-300"
                        >
                          {member.name}
                        </Link>
                      ) : (
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">
                          {member.name}
                        </span>
                      )}
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{member.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                      {member.scopedSub}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {data.roles.map((role) => {
                          const assigned = member.roleIds.includes(role.id);
                          return (
                            <button
                              key={role.id}
                              type="button"
                              onClick={() =>
                                toggleMemberRole(member.userId, role.id, assigned)
                              }
                              className={`rounded border px-2 py-0.5 font-mono text-[11px] transition ${
                                assigned
                                  ? "border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200"
                                  : "border-zinc-300 bg-zinc-50 text-zinc-500 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
                              }`}
                            >
                              {role.name}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleMemberBan(member.userId, member.isServiceBanned)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          member.isServiceBanned
                            ? "bg-red-500/15 text-red-700 hover:bg-red-500/25 dark:bg-red-500/20 dark:text-red-200 dark:hover:bg-red-500/30"
                            : "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                        }`}
                      >
                        {member.isServiceBanned ? "Banned (Unban)" : "Allowed (Ban)"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
