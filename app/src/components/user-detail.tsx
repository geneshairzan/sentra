"use client";

import { ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export type UserDetailData = {
  user: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string | null;
    isAdmin: boolean;
    isBanned: boolean;
  };
  services: Array<{
    serviceUuid: string;
    serviceId: string;
    name: string;
    isActive: boolean;
    enrolled: boolean;
    isBanned: boolean;
    scopedSub: string;
    availableRoles: Array<{ id: string; name: string }>;
    assignedRoleIds: string[];
  }>;
};

export function UserDetail({ initial }: { initial: UserDetailData }) {
  const [data, setData] = useState<UserDetailData>(initial);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

  async function reload() {
    const res = await fetch(`/api/admin/users/${data.user.id}`);
    if (res.ok) {
      setData((await res.json()) as UserDetailData);
    }
  }

  async function updateUserFlags(patch: { isAdmin?: boolean; isBanned?: boolean }) {
    setErrorMsg(null);
    const res = await fetch(`/api/admin/users/${data.user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(json.error ?? "Failed to update user");
      return;
    }
    await reload();
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await fetch(`/api/admin/users/${data.user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(json.error ?? "Failed to update password");
      return;
    }
    setNewPassword("");
    setStatusMsg("Password updated.");
  }

  async function toggleServiceBan(serviceUuid: string, current: boolean) {
    setErrorMsg(null);
    const res = await fetch(`/api/admin/users/${data.user.id}/services/${serviceUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isBanned: !current }),
    });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setErrorMsg(json.error ?? "Failed to update Service access");
      return;
    }
    await reload();
  }

  async function toggleServiceRole(
    serviceUuid: string,
    roleId: string,
    currentRoleIds: string[],
    currentlyAssigned: boolean,
  ) {
    setErrorMsg(null);
    const nextRoleIds = currentlyAssigned
      ? currentRoleIds.filter((id) => id !== roleId)
      : [...currentRoleIds, roleId];

    const res = await fetch(`/api/admin/users/${data.user.id}/services/${serviceUuid}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleIds: nextRoleIds }),
    });
    if (!res.ok) {
      const json = (await res.json()) as { error?: string };
      setErrorMsg(json.error ?? "Failed to update Roles");
      return;
    }
    await reload();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Users
        </Link>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="flex items-center gap-4">
            {data.user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.user.avatarUrl}
                alt={data.user.name}
                className="h-12 w-12 rounded-full border border-zinc-300 dark:border-zinc-700"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-200 text-sm font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                {data.user.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                  {data.user.name}
                </h1>
                {data.user.isAdmin && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                    <ShieldCheck className="h-3 w-3" /> Admin
                  </span>
                )}
              </div>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">{data.user.email}</p>
              <p className="mt-0.5 font-mono text-xs text-zinc-500">auth_id: {data.user.id}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => updateUserFlags({ isAdmin: !data.user.isAdmin })}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {data.user.isAdmin ? "Revoke Admin" : "Promote to Admin"}
            </button>
            <button
              type="button"
              onClick={() => updateUserFlags({ isBanned: !data.user.isBanned })}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                data.user.isBanned
                  ? "bg-emerald-600 text-white hover:bg-emerald-500"
                  : "bg-red-500/15 text-red-700 hover:bg-red-500/25 dark:bg-red-500/20 dark:text-red-200 dark:hover:bg-red-500/30"
              }`}
            >
              {data.user.isBanned ? "Unban Globally" : "Ban Globally"}
            </button>
          </div>
        </div>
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

      <form
        onSubmit={updatePassword}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60"
      >
        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Set / Update Local Password (min 6 chars)
          </label>
          <input
            type="password"
            minLength={6}
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password..."
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-zinc-200 px-4 py-1.5 text-sm font-medium text-zinc-900 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
        >
          Update Password
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
          Service Access & RBAC Roles
        </h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
          {data.services.length === 0 ? (
            <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No Services created yet.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Scoped Subject (`sub`)</th>
                  <th className="px-4 py-3 font-medium">Assigned Roles</th>
                  <th className="px-4 py-3 font-medium text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                {data.services.map((svc) => (
                  <tr key={svc.serviceUuid}>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/services/${svc.serviceUuid}`}
                        className="font-medium text-zinc-900 hover:text-indigo-600 dark:text-zinc-100 dark:hover:text-indigo-300"
                      >
                        {svc.name}
                      </Link>
                      <p className="text-xs text-zinc-500">
                        {svc.enrolled ? "Enrolled" : "Not logged in yet"}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-zinc-700 dark:text-zinc-300">
                      {svc.scopedSub}
                    </td>
                    <td className="px-4 py-3">
                      {svc.availableRoles.length === 0 ? (
                        <span className="text-xs text-zinc-500">No roles defined</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {svc.availableRoles.map((role) => {
                            const assigned = svc.assignedRoleIds.includes(role.id);
                            return (
                              <button
                                key={role.id}
                                type="button"
                                onClick={() =>
                                  toggleServiceRole(
                                    svc.serviceUuid,
                                    role.id,
                                    svc.assignedRoleIds,
                                    assigned,
                                  )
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
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleServiceBan(svc.serviceUuid, svc.isBanned)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          svc.isBanned
                            ? "bg-red-500/15 text-red-700 hover:bg-red-500/25 dark:bg-red-500/20 dark:text-red-200 dark:hover:bg-red-500/30"
                            : "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                        }`}
                      >
                        {svc.isBanned ? "Banned (Unban)" : "Allowed (Ban)"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
