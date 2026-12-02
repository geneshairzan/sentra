import { NextResponse } from "next/server";
import { getPool } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getPool().query("SELECT 1");
    return NextResponse.json({ status: "ok", db: "connected" }, { status: 200 });
  } catch (error) {
    console.error("[health] Database check failed:", error);
    return NextResponse.json({ status: "error", db: "disconnected" }, { status: 503 });
  }
}
