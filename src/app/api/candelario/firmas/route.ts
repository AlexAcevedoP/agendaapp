import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const pool = getDbPool();
    const [rows] = await pool.query(
      `SELECT id, c_sig_name FROM app_fd_sig_cot ORDER BY c_sig_name ASC`
    );
    return NextResponse.json({ ok: true, data: rows });
  } catch (err: any) {
    console.error('/api/candelario/firmas GET error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
