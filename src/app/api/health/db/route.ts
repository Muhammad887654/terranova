import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [result] = await query<{ database: string; server_time: string }>(
      "SELECT current_database() AS database, now()::text AS server_time",
    );
    return NextResponse.json({ ok: true, database: result.database, serverTime: result.server_time });
  } catch (error) {
    console.error("[health.db]", error);
    return NextResponse.json({ ok: false, error: "Database unavailable" }, { status: 503 });
  }
}
