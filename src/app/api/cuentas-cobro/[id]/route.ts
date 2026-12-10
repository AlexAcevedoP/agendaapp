import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyControlPagosChange } from "@/../lib/notify-control-pagos";
import { abonarDotacionAlGuardarCuenta, recalcularServiciosDeCuenta } from "@/lib/dotacion-cuentas";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const pool = getDbPool();
    const { id } = await context.params;
    const [rows]: any = await pool.query(
      `SELECT 
         c.id,
         COALESCE(
           CONCAT(TRIM(ac.c_name), ' ', TRIM(ac.c_apellidos)), 
           c.createdByName
         ) AS createdByName,
         c.dateCreated,
         c.c_total,
         c.c_extra_hour_value,
         c.c_adjust,
         c.c_withhold,
         c.c_devolver,
         c.c_cc_status,
         c.c_pay_status,
         c.link_alegra,
         c.c_id_alegra,
         c.c_documento,
         ac.c_address AS c_direccion,
         ac.c_email AS c_email,
         c.c_observations,
         c.c_signature,
         pm.c_bank_name,
         pm.c_account_type,
         pm.c_account_number,
         pm.c_cc,
         c.corte_id
       FROM app_fd_cuenta_cobro c
       LEFT JOIN app_fd_payment_methods pm
         ON pm.id = c.c_payment_method
       LEFT JOIN app_fd_alegra_contacts ac
         ON ac.c_id_alegra = c.c_id_alegra
       WHERE c.id = ?
       LIMIT 1`,
      [id]
    );
    const item = Array.isArray(rows) && rows.length ? rows[0] : null;
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const [services]: any = await pool.query(
      `SELECT 
         id,
         c_fecha,
         c_cot_number,
         c_c_full_name,
         c_fk,
         c_extra_hours,
         c_doc_status,
         c_nombre_ph_empresa,
         c_funcion,
         c_id_alegra,
         c_service_value,
         c_descripcion_servicio
       FROM app_fd_con_cuentas_cobro
       WHERE c_fk = ?
       ORDER BY dateCreated ASC, id ASC`,
      [id]
    );

    return NextResponse.json({ ...item, services: Array.isArray(services) ? services : [] });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const pool = getDbPool();
    const { id } = await context.params;
    const body = await req.json();

    const sets: string[] = [];
    const values: any[] = [];

    if (Object.prototype.hasOwnProperty.call(body, 'c_observations')) {
      const obs = typeof body.c_observations === 'string' ? body.c_observations : '';
      sets.push('c_observations = ?');
      values.push(obs);
    }

    const toNumber = (v: any) => {
      if (v === null || v === undefined) return null;
      if (typeof v === 'number') return Number.isFinite(v) ? v : null;
      if (typeof v === 'string') {
        const digits = v.replace(/[^0-9\-\.]/g, '');
        if (!digits) return null;
        const n = Number(digits);
        return Number.isFinite(n) ? n : null;
      }
      return null;
    };

    if (Object.prototype.hasOwnProperty.call(body, 'c_extra_hour_value')) {
      sets.push('c_extra_hour_value = ?');
      values.push(toNumber(body.c_extra_hour_value));
    }
    if (Object.prototype.hasOwnProperty.call(body, 'c_adjust')) {
      sets.push('c_adjust = ?');
      values.push(toNumber(body.c_adjust));
    }
    if (Object.prototype.hasOwnProperty.call(body, 'c_withhold')) {
      sets.push('c_withhold = ?');
      values.push(toNumber(body.c_withhold));
    }
    if (Object.prototype.hasOwnProperty.call(body, 'c_devolver')) {
      sets.push('c_devolver = ?');
      values.push(toNumber(body.c_devolver));
    }

    const toBool = (v: any) => {
      if (typeof v === 'boolean') return v;
      if (typeof v === 'number') return v === 1;
      if (typeof v === 'string') {
        const s = v.trim().toLowerCase();
        return s === '1' || s === 'true' || s === 'si' || s === 'sí' || s === 'aprobado' || s === 'pagado';
      }
      return false;
    };

    if (Object.prototype.hasOwnProperty.call(body, 'c_cc_status')) {
      sets.push('c_cc_status = ?');
      values.push(toBool(body.c_cc_status) ? 'true' : 'false');
    }
    if (Object.prototype.hasOwnProperty.call(body, 'c_pay_status')) {
      sets.push('c_pay_status = ?');
      values.push(toBool(body.c_pay_status) ? 'true' : 'false');
      if (!toBool(body.c_pay_status)) {
        sets.push('link_alegra = NULL');
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'corte_id')) {
      const corteVal = body.corte_id === null || body.corte_id === '' ? null : Number(body.corte_id);
      if (corteVal !== null) {
        const [corteRows]: any = await pool.query(`SELECT id FROM cortes WHERE id = ?`, [corteVal]);
        if (corteRows.length === 0) {
          return NextResponse.json({ error: "El corte especificado no existe" }, { status: 400 });
        }
      }
      sets.push('corte_id = ?');
      values.push(corteVal);
    }

    if (sets.length === 0) {
      return NextResponse.json({ ok: true });
    }

    const sql = `UPDATE app_fd_cuenta_cobro SET ${sets.join(', ')} WHERE id = ?`;
    values.push(id);
    const [res]: any = await pool.query(sql, values);
    if (res.affectedRows === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (Object.prototype.hasOwnProperty.call(body, 'corte_id')) {
      const digits = String(id).replace(/[^0-9]/g, "");
      if (digits) {
        const corteVal = body.corte_id === null || body.corte_id === '' ? null : Number(body.corte_id);
        await pool.query(
          `UPDATE payments_control SET corte_id = ? WHERE cuenta_cobro_id = ?`,
          [corteVal, parseInt(digits, 10)]
        );
        notifyControlPagosChange();
      }
    }

    // Al aprobar, desaprobar o cambiar «Retener / Descontar», lo retenido se abona solo a la
    // dotación del prestador (ver src/lib/dotacion-cuentas.ts). Las cuentas anteriores al corte no suman.
    const tocaDotacion = ['c_cc_status', 'c_withhold'].some((campo) => Object.prototype.hasOwnProperty.call(body, campo));
    const dotacion = tocaDotacion ? await abonarDotacionAlGuardarCuenta(req, pool, String(id)) : null;
    // Aprobar o desaprobar cambia los servicios que el prestador lleva para su rango (src/lib/rangos-db.ts).
    if (Object.prototype.hasOwnProperty.call(body, 'c_cc_status')) await recalcularServiciosDeCuenta(pool, String(id));

    return NextResponse.json(dotacion ? { ok: true, dotacion } : { ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
