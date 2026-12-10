import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    let id = (searchParams.get('id') || '').trim();
    let cotizacion = (searchParams.get('cotizacion') || '').trim();

    if (!id && cotizacion) id = cotizacion;
    if (!id) return NextResponse.json({ ok: true, data: null });

    const up = id.toUpperCase();
    const normalized = up.startsWith('COT-') ? up : `COT-${up}`;

    const pool = getDbPool();
    const [rows] = await pool.query(
      `SELECT c_telefono_admin, c_nombre_admin FROM app_fd_sol_cot_client WHERE UPPER(id) = ?`,
      [normalized]
    );

    const row = (rows as any[])[0] || null;
    return NextResponse.json({ ok: true, data: row });
  } catch (err: any) {
    console.error('/api/candelario/cliente GET error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
