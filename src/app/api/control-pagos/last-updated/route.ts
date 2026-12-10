import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const pool = getDbPool();
    const [[row]]: any = await pool.query(
      `SELECT MAX(updated_at) as lastUpdated FROM payments_control`
    );
    return NextResponse.json({ lastUpdated: row?.lastUpdated ?? null });
  } catch (e: any) {
    return NextResponse.json({ lastUpdated: null }, { status: 500 });
  }
}
