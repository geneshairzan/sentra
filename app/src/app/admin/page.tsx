import { eq, sql } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { services, serviceUsers, users } from "@/db/schema";
import { getIssuerUrl } from "@/lib/env";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ skip?: string }>;
}) {
  const params = await searchParams;
  const currentUser = await getCurrentSessionUser();
  if (!currentUser || currentUser.isBanned) {
    redirect("/login?return_to=%2Fadmin");
  }
  if (currentUser.isAdmin && currentUser.isDefaultBootstrap && params.skip !== "1") {
    redirect("/admin/setup");
  }

  const [svcCounts, userCounts, membershipCount] = currentUser.isAdmin
    ? await Promise.all([
        db
          .select({
            total: sql<number>`count(*)::int`,
            active: sql<number>`count(*) filter (where ${services.isActive})::int`,
          })
          .from(services),
        db
          .select({
            total: sql<number>`count(*)::int`,
            banned: sql<number>`count(*) filter (where ${users.isBanned})::int`,
          })
          .from(users),
        db.select({ total: sql<number>`count(*)::int` }).from(serviceUsers),
      ])
    : await Promise.all([
        db
          .select({
            total: sql<number>`count(*)::int`,
            active: sql<number>`count(*) filter (where ${services.isActive})::int`,
          })
          .from(services)
          .where(eq(services.ownerId, currentUser.id)),
        Promise.resolve([]),
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(serviceUsers)
          .innerJoin(services, eq(serviceUsers.serviceId, services.id))
          .where(eq(services.ownerId, currentUser.id)),
      ]);

  const issuer = getIssuerUrl();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Overview
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {currentUser.isAdmin
            ? "Central authentication realm summary and OIDC endpoints."
            : "Your owned Services summary and OIDC endpoints."}
        </p>
      </div>

      <div className={`grid gap-4 ${currentUser.isAdmin ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <Link
          href="/admin/services"
          className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {currentUser.isAdmin ? "Services" : "My Services"}
          </p>
          <p className="mt-2 text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
            {svcCounts[0]?.total ?? 0}
          </p>
          <p className="mt-1 text-xs text-zinc-500">{svcCounts[0]?.active ?? 0} active realms</p>
        </Link>

        {currentUser.isAdmin && (
          <Link
            href="/admin/users"
            className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Users
            </p>
            <p className="mt-2 text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
              {userCounts[0]?.total ?? 0}
            </p>
            <p className="mt-1 text-xs text-zinc-500">{userCounts[0]?.banned ?? 0} globally banned</p>
          </Link>
        )}

        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Service Enrollments
          </p>
          <p className="mt-2 text-3xl font-semibold text-zinc-900 dark:text-zinc-100">
            {membershipCount[0]?.total ?? 0}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {currentUser.isAdmin
              ? "Total User × Service links"
              : "Enrollments across your Services"}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60">
        <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-100">
          OIDC / OAuth 2.0 Endpoints
        </h2>
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          Use these endpoints in your games or OIDC client libraries.
        </p>

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          {[
            ["Issuer", issuer],
            ["Discovery", `${issuer}/.well-known/openid-configuration`],
            ["JWKS", `${issuer}/.well-known/jwks.json`],
            ["Authorize (PKCE)", `${issuer}/oauth/authorize`],
            ["Token", `${issuer}/oauth/token`],
            ["UserInfo", `${issuer}/oauth/userinfo`],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/70"
            >
              <dt className="text-xs text-zinc-500">{label}</dt>
              <dd className="mt-0.5 truncate font-mono text-xs text-zinc-800 dark:text-zinc-200">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
