import { NextResponse } from "next/server";
import { getCurrentSessionUser, type SessionUser } from "./session";

export async function withAdminAuth(): Promise<
  { admin: SessionUser; errorResponse?: never } | { admin?: never; errorResponse: NextResponse }
> {
  const user = await getCurrentSessionUser();
  if (!user) {
    return { errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (user.isBanned || !user.isAdmin) {
    return { errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { admin: user };
}
