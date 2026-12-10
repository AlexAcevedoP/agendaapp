import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { recalcularServiciosDeCuenta } from "@/lib/dotacion-cuentas";

export async function POST(req: Request) {
  try {
    const pool = getDbPool();
    const body = await req.json();

    const parentId = body.c_fk;
    if (!parentId) {
      return NextResponse.json({ error: "c_fk (parent cuenta id) is required" }, { status: 400 });
    }

    const [[parent]]: any = await pool.query(
      'SELECT id, c_pay_status FROM app_fd_cuenta_cobro WHERE id = ? LIMIT 1',
      [parentId]
    );
    if (!parent) {
      return NextResponse.json({ error: "Parent cuenta not found" }, { status: 404 });
    }

    const toNumber = (v: any) => {
      if (v === null || v === undefined) return null;
      if (typeof v === 'number') return Number.isFinite(v) ? v : null;
      if (typeof v === 'string') {
        const digits = v.replace(/[^0-9\-.]/g, '');
        if (!digits) return null;
        const n = Number(digits);
        return Number.isFinite(n) ? n : null;
      }
      return null;
    };

    const [result]: any = await pool.query(
      `INSERT INTO app_fd_con_cuentas_cobro
        (id, c_fk, c_cot_number, c_nombre_ph_empresa, c_funcion, c_fecha, c_service_value, c_extra_hours, c_descripcion_servicio, dateCreated)
       VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        parentId,
        body.c_cot_number || null,
        body.c_nombre_ph_empresa || null,
        body.c_funcion || null,
        body.c_fecha || null,
        toNumber(body.c_service_value),
        toNumber(body.c_extra_hours),
        toNumber(body.c_descripcion_servicio),
      ]
    );

    const newId = result.insertId;

    const [[agg]]: any = await pool.query(
      `SELECT
         COALESCE(SUM(COALESCE(c_service_value,0) + COALESCE(c_descripcion_servicio,0)), 0) AS total
       FROM app_fd_con_cuentas_cobro
       WHERE c_fk = ?`,
      [parentId]
    );
    const newTotal = agg?.total ?? 0;
    await pool.query(
      'UPDATE app_fd_cuenta_cobro SET c_total = ? WHERE id = ? LIMIT 1',
      [newTotal, parentId]
    );

    // Un servicio más o menos en la cuenta cambia los servicios del prestador para su rango.
    await recalcularServiciosDeCuenta(pool, String(parentId));

    return NextResponse.json({ ok: true, id: newId });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
