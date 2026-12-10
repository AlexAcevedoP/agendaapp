import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { recalcularServiciosDeCuenta } from "@/lib/dotacion-cuentas";

export async function PATCH(req: Request, context: { params: Promise<{ serviceId: string }> }) {
  try {
    const pool = getDbPool();
    const { serviceId } = await context.params;
    const body = await req.json();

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

    const sets: string[] = [];
    const values: any[] = [];

    if (Object.prototype.hasOwnProperty.call(body, 'c_service_value')) {
      sets.push('c_service_value = ?');
      values.push(toNumber(body.c_service_value));
    }
    if (Object.prototype.hasOwnProperty.call(body, 'c_extra_hours')) {
      const v = body.c_extra_hours;
      const n = typeof v === 'number' ? v : Number(String(v).replace(/[^0-9.\-]/g, ''));
      sets.push('c_extra_hours = ?');
      values.push(Number.isFinite(n) ? n : null);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'c_descripcion_servicio')) {
      sets.push('c_descripcion_servicio = ?');
      values.push(toNumber(body.c_descripcion_servicio));
    }

    if (sets.length === 0) {
      return NextResponse.json({ ok: true });
    }

    const updateSql = `UPDATE app_fd_con_cuentas_cobro SET ${sets.join(', ')} WHERE id = ?`;
    values.push(serviceId);
    const [res]: any = await pool.query(updateSql, values);
    if (!res || res.affectedRows === 0) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }

    const [[parentRow]]: any = await pool.query(
      'SELECT c_fk FROM app_fd_con_cuentas_cobro WHERE id = ? LIMIT 1',
      [serviceId]
    );
    const parentId = parentRow?.c_fk;

    if (parentId != null) {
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
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ serviceId: string }> }) {
  try {
    const pool = getDbPool();
    const { serviceId } = await context.params;

    const [[row]]: any = await pool.query(
      'SELECT c_fk FROM app_fd_con_cuentas_cobro WHERE id = ? LIMIT 1',
      [serviceId]
    );

    if (!row) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }

    const parentId = row.c_fk;

    await pool.query('DELETE FROM app_fd_con_cuentas_cobro WHERE id = ?', [serviceId]);
    if (parentId != null) await recalcularServiciosDeCuenta(pool, String(parentId));

    if (parentId != null) {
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
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
