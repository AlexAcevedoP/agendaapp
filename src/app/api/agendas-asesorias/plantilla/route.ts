import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureLogTable, insertLog } from "./log-helper";
import { sincronizarReservasTrasCambioDeItem } from "@/lib/reservas-desde-items";

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      c_fk,
      c_nombre_dp,
      c_descripcion,
      c_precio,
      c_total,
      c_impuesto,
      c_descuento,
      c_name,
      c_cantidad,
      c_descuento_val,
      c_val_iva,
      c_subtotal,
      createdBy,
      createdByName
    } = body;

    if (!c_fk) {
      return NextResponse.json({ error: true, message: "c_fk es requerido" }, { status: 400 });
    }

    const userName = createdByName || 'Admin';
    const userEmail = createdBy || 'admin';

    const pool = getDbPool();

    const itemId = crypto.randomUUID();

    const query = `
      INSERT INTO app_fd_plantilla_cotizacion (
        id,
        dateCreated,
        dateModified,
        createdBy,
        createdByName,
        modifiedBy,
        modifiedByName,
        c_nombre_dp,
        c_descripcion,
        c_precio,
        c_total,
        c_impuesto,
        c_fk,
        c_descuento,
        c_name,
        c_cantidad,
        c_descuento_val,
        c_val_iva,
        c_subtotal
      ) VALUES (
        ?,
        NOW(),
        NOW(),
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?
      )
    `;

    await pool.query(query, [
      itemId,
      userEmail,
      userName,
      userEmail,
      userName,
      c_nombre_dp || null,
      c_descripcion || null,
      c_precio || '0',
      c_total || '0',
      c_impuesto || '0',
      c_fk,
      c_descuento || '0',
      c_name || null,
      c_cantidad || '1',
      c_descuento_val || '0',
      c_val_iva || '0',
      c_subtotal || '0'
    ]);

    try {
      await ensureLogTable(pool);
      await insertLog(pool, itemId, 'create', null, null, c_name || 'Nuevo item', userEmail, userName);
    } catch (logErr) {
      console.warn('Error al registrar log de creación (no crítico):', logErr);
    }

    const reservas = await sincronizarReservasTrasCambioDeItem({
      cotizacionId: c_fk,
      despues: { c_nombre_dp, c_name, c_descripcion, c_cantidad },
      usuario: userName,
    });

    return NextResponse.json({
      success: true,
      message: "Item creado correctamente",
      data: { id: itemId },
      ...reservas
    });

  } catch (err: any) {
    console.error("POST /api/agendas-asesorias/plantilla error:", err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
