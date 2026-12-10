import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyControlPagosChange } from "@/../lib/notify-control-pagos";

export const runtime = 'nodejs';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const pool = getDbPool();
    const { id } = await context.params;

    const [rows]: any = await pool.query(
      `SELECT pc.*, cor.name AS corte_name FROM payments_control pc
       LEFT JOIN cortes cor ON cor.id = pc.corte_id
       WHERE pc.id = ? LIMIT 1`,
      [id]
    );

    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }

    const row = rows[0];
    const valorCdc = parseFloat(row.valor_total) || 0;
    const retencion = parseFloat(row.retencion_descuento) || 0;
    const devolver = parseFloat(row.valor_devolver) || 0;
    const valorAPagar = valorCdc - retencion + devolver;

    let fechaServicio = '';
    const rawDate = row.fecha_envio || row.created_at;
    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        fechaServicio = d.toISOString().split('T')[0];
      }
    }

    return NextResponse.json({
      alegra_bill_id: row.alegra_bill_id || '',
      alegra_payment_id: row.alegra_payment_id || '',
      control_id: row.id,
      cuenta_cobro_id: row.cuenta_cobro_id,
      documento_soporte: row.alegra_bill_number || '—',
      documento_pago: row.alegra_payment_number || '—',
      prestador_servicio: row.prestador_nombre || '—',
      fecha_servicio: fechaServicio,
      unidad: row.unidad || '',
      valor_cdc: valorCdc,
      entidad_bancaria: row.entidad_bancaria || '',
      tipo_cuenta: row.tipo_cuenta || '',
      numero_cuenta: row.numero_cuenta || '',
      banco_destino: row.banco_destino || '',
      inscrito_como: row.inscrito_como || '',
      retencion_descuento: retencion,
      valor_devolver: devolver,
      valor_a_pagar: valorAPagar,
      pasa_por_banco: row.pasa_por_banco === 1,
      observaciones: row.observaciones || '',
      observacionescontabilidad: row.observacionescontabilidad || '',
      identificacion: row.identificacion || '',
      group_id: row.group_id ?? null,
      estado: row.estado || 'montado',
      corte_id: row.corte_id ?? null,
      corte_name: row.corte_name || null,
      status: 'paid',
      aprobado: true,
      pagado: true,
      created_at: row.created_at,
      updated_at: row.updated_at
    });

  } catch (e: any) {
    console.error('Error en GET /api/control-pagos/[id]:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const pool = getDbPool();
    const { id } = await context.params;
    const body = await req.json();

    const allowedFields = [
      'banco_destino',
      'inscrito_como',
      'retencion_descuento',
      'valor_devolver',
      'pasa_por_banco',
      'alegra_bill_id',
      'alegra_bill_number',
      'alegra_payment_id',
      'alegra_payment_number',
      'observaciones',
      'observacionescontabilidad',
      'group_id',
      'estado',
      'fecha_envio',
      'valor_total',
      'sort_order',
      'corte_id',
      'identificacion',
      'entidad_bancaria',
      'tipo_cuenta',
      'numero_cuenta',
      'prestador_nombre',
      'unidad'
    ];

    const updates: string[] = [];
    const values: any[] = [];

    if (Object.prototype.hasOwnProperty.call(body, 'corte_id') && body.corte_id !== null && body.corte_id !== '') {
      const [corteRows]: any = await pool.query(`SELECT id FROM cortes WHERE id = ?`, [Number(body.corte_id)]);
      if (corteRows.length === 0) {
        return NextResponse.json({ error: "El corte especificado no existe" }, { status: 400 });
      }
    }

    Object.keys(body).forEach(key => {
      if (allowedFields.includes(key)) {
        updates.push(`${key} = ?`);
        let value = body[key];
        if (key === 'inscrito_como' && value === '') {
          value = null;
        }

        if (key === 'group_id') {
          if (value === '' || value === undefined) {
            value = null;
          }
          if (value !== null) {
            const n = Number(value);
            if (!Number.isFinite(n)) {
              value = null;
            } else {
              if (n < -2147483648 || n > 2147483647) {
                value = null;
              } else {
                value = Math.trunc(n);
              }
            }
          }
        }
        values.push(value);
      }
    });

    if (updates.length === 0) {
      return NextResponse.json(
        { error: "No hay campos válidos para actualizar" },
        { status: 400 }
      );
    }

    values.push(id);

    await pool.query(
      `UPDATE payments_control SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    if (Object.prototype.hasOwnProperty.call(body, 'corte_id')) {
      const [rows]: any = await pool.query(
        `SELECT cuenta_cobro_id FROM payments_control WHERE id = ?`,
        [id]
      );
      if (rows?.[0]?.cuenta_cobro_id) {
        const ccId = rows[0].cuenta_cobro_id;
        const corteVal = body.corte_id === null || body.corte_id === '' ? null : Number(body.corte_id);
        await pool.query(
          `UPDATE app_fd_cuenta_cobro SET corte_id = ? WHERE id = ?`,
          [corteVal, `CC-${ccId}`]
        );
      }
    }

    notifyControlPagosChange();

    return NextResponse.json({ success: true });

  } catch (e: any) {
    console.error('Error en PATCH /api/control-pagos/[id]:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const pool = getDbPool();
    const { id } = await context.params;

    await pool.query(`UPDATE payments_control SET deleted_at = NOW() WHERE id = ?`, [id]);

    notifyControlPagosChange();

    return NextResponse.json({ success: true });

  } catch (e: any) {
    console.error('Error en DELETE /api/control-pagos/[id]:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
