import { and, eq, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { apiTokens } from "@/db/schema";
import { withAdminAuth } from "@/lib/admin-api";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ tokenId: string }> },
) {
  const auth = await withAdminAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { tokenId } = await context.params;
  const updated = await db
    .update(apiTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(apiTokens.id, tokenId),
        eq(apiTokens.userId, auth.admin.id),
        isNull(apiTokens.revokedAt),
      ),
    )
    .returning({ id: apiTokens.id });

  if (!updated[0]) {
    return NextResponse.json({ error: "Token not found or already revoked" }, { status: 404 });
  }

  return NextResponse.json({ revoked: true });
}
