import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureLogTable, insertLog } from "../../log-helper";
import { sincronizarReservasTrasCambioDeItem } from "@/lib/reservas-desde-items";

export const runtime = 'nodejs';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: itemId } = await params;
    const body = await req.json();
    const { field, value, modifiedBy, modifiedByName } = body;

    if (!itemId || !field) {
      return NextResponse.json({ error: true, message: "ID de item y campo son requeridos" }, { status: 400 });
    }

    const pool = getDbPool();

    const allowedFields = [
      'c_descuento', 'c_precio', 'c_impuesto', 'c_cantidad', 'c_descripcion',
      'c_name', 'c_nombre_dp', 'c_subtotal', 'c_total', 'c_descuento_val', 'c_val_iva'
    ];
    if (!allowedFields.includes(field)) {
      return NextResponse.json({ error: true, message: `Campo no permitido: ${field}` }, { status: 400 });
    }

    const [rows]: any = await pool.query(
      `SELECT ${field}, c_fk, c_nombre_dp, c_id_alegra, c_name, c_descripcion, c_cantidad
         FROM app_fd_plantilla_cotizacion WHERE id = ?`,
      [itemId]
    );
    const itemAntes = rows.length > 0 ? rows[0] : null;
    const oldValue = itemAntes ? String(itemAntes[field] ?? '') : '';

    const userName = modifiedByName || 'admin';
    const userEmail = modifiedBy || 'admin';

    const query = `
      UPDATE app_fd_plantilla_cotizacion
      SET ${field} = ?, dateModified = NOW(), modifiedBy = ?, modifiedByName = ?
      WHERE id = ?
    `;

    await pool.query(query, [value, userEmail, userName, itemId]);

    const calculatedFields = ['c_subtotal', 'c_total', 'c_descuento_val', 'c_val_iva'];

    if (String(value) !== oldValue && !calculatedFields.includes(field)) {
      try {
        await ensureLogTable(pool);
        await insertLog(pool, itemId, 'update', field, oldValue, String(value), userEmail, userName);
      } catch (logErr) {
        console.warn('Error al registrar log (no crítico):', logErr);
      }
    }

    const reservas = await sincronizarReservasTrasCambioDeItem({
      cotizacionId: itemAntes?.c_fk,
      antes: itemAntes,
      despues: itemAntes ? { ...itemAntes, [field]: value } : null,
      campos: [field],
      usuario: userName,
    });

    return NextResponse.json({
      success: true,
      message: "Campo actualizado correctamente",
      ...reservas
    });

  } catch (err: any) {
    console.error(`/api/agendas-asesorias/plantilla/${(await params).id}/field error:`, err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
