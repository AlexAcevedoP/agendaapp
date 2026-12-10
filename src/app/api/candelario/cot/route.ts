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
    const [headerRows] = await pool.query(
      `SELECT dateCreated FROM app_fd_sol_cot WHERE UPPER(c_id_cot) = ? LIMIT 1`,
      [normalized]
    );
    const header = (headerRows as any[])[0] || null;

    const [itemsRows] = await pool.query(
      `SELECT id, dateCreated, dateModified, createdByName, modifiedByName,
              c_nombre_dp, c_descripcion, c_precio, c_total, c_impuesto, c_fk, c_descuento,
              c_name, c_cantidad, c_descuento_val, c_val_iva, c_id_alegra, c_ppp, c_ts, c_subtotal
         FROM app_fd_plantilla_cotizacion
        WHERE UPPER(c_fk) = ?
        ORDER BY dateCreated ASC`,
      [normalized]
    );

    return NextResponse.json({ ok: true, data: { header, items: itemsRows } });
  } catch (err: any) {
    console.error('/api/candelario/cot GET error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
