import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyControlPagosChange } from "@/../lib/notify-control-pagos";

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const pool = getDbPool();
    const body = await req.json();

    const { updates } = body;

    if (!Array.isArray(updates) || updates.length === 0) {
      return NextResponse.json(
        { error: "Se requiere un array de updates con { id, sort_order }" },
        { status: 400 }
      );
    }

    const ids: number[] = [];
    const cases: string[] = [];
    const values: any[] = [];

    for (const u of updates) {
      if (typeof u.id !== 'number' || typeof u.sort_order !== 'number') continue;
      ids.push(u.id);
      cases.push('WHEN id = ? THEN ?');
      values.push(u.id, u.sort_order);
    }

    if (ids.length === 0) {
      return NextResponse.json(
        { error: "No hay updates válidos" },
        { status: 400 }
      );
    }

    const placeholders = ids.map(() => '?').join(',');
    values.push(...ids);

    await pool.query(
      `UPDATE payments_control
       SET sort_order = CASE ${cases.join(' ')} ELSE sort_order END
       WHERE id IN (${placeholders})`,
      values
    );

    notifyControlPagosChange();

    return NextResponse.json({ success: true, updated: ids.length });

  } catch (e: any) {
    console.error('Error en POST /api/control-pagos/reorder:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
