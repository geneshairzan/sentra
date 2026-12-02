import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { TokensManager } from "@/components/tokens-manager";
import { db } from "@/db";
import { apiTokens } from "@/db/schema";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminTokensPage() {
  const user = await getCurrentSessionUser();
  if (!user || user.isBanned) {
    redirect("/login?return_to=%2Fadmin%2Ftokens");
  }

  const rows = await db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      tokenPrefix: apiTokens.tokenPrefix,
      lastUsedAt: apiTokens.lastUsedAt,
      expiresAt: apiTokens.expiresAt,
      revokedAt: apiTokens.revokedAt,
      createdAt: apiTokens.createdAt,
    })
    .from(apiTokens)
    .where(eq(apiTokens.userId, user.id))
    .orderBy(desc(apiTokens.createdAt));

  return (
    <TokensManager
      isAdmin={user.isAdmin}
      initialTokens={rows.map((r) => ({
        ...r,
        lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
        expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
        revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
