import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureLogTable, insertLog } from "../log-helper";
import { sincronizarReservasTrasCambioDeItem } from "@/lib/reservas-desde-items";

const CAMPOS_RESERVA = 'c_fk, c_nombre_dp, c_id_alegra, c_name, c_descripcion, c_cantidad';

export const runtime = 'nodejs';

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: itemId } = await params;

    if (!itemId) {
      return NextResponse.json({ error: true, message: "ID de item es requerido" }, { status: 400 });
    }

    const url = new URL(req.url);
    const modifiedBy = url.searchParams.get('modifiedBy') || 'admin';
    const modifiedByName = url.searchParams.get('modifiedByName') || 'Admin';

    const pool = getDbPool();

    const [rows]: any = await pool.query(
      `SELECT ${CAMPOS_RESERVA} FROM app_fd_plantilla_cotizacion WHERE id = ?`,
      [itemId]
    );
    const itemAntes = rows.length > 0 ? rows[0] : null;
    const itemName = itemAntes ? (itemAntes.c_name || itemAntes.c_nombre_dp || 'Item') : 'Item';

    const query = `
      DELETE FROM app_fd_plantilla_cotizacion
      WHERE id = ?
    `;

    await pool.query(query, [itemId]);

    try {
      await ensureLogTable(pool);
      await insertLog(pool, itemId, 'delete', null, itemName, null, modifiedBy, modifiedByName);
    } catch (logErr) {
      console.warn('Error al registrar log de eliminación (no crítico):', logErr);
    }

    const reservas = await sincronizarReservasTrasCambioDeItem({
      cotizacionId: itemAntes?.c_fk,
      antes: itemAntes,
      usuario: modifiedByName,
    });

    return NextResponse.json({
      success: true,
      message: "Item eliminado correctamente",
      ...reservas
    });

  } catch (err: any) {
    console.error(`/api/agendas-asesorias/plantilla/${(await params).id} DELETE error:`, err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: itemId } = await params;

    if (!itemId) {
      return NextResponse.json({ error: true, message: "ID de item es requerido" }, { status: 400 });
    }

    const body = await req.json();

    const { modifiedBy, modifiedByName, ...fieldsToUpdate } = body;
    const userName = modifiedByName || 'admin';
    const userEmail = modifiedBy || 'admin';

    const updateFields = Object.keys(fieldsToUpdate);
    if (updateFields.length === 0) {
      return NextResponse.json({ error: true, message: "No se proporcionaron campos para actualizar" }, { status: 400 });
    }

    const pool = getDbPool();

    const selectFields = updateFields.join(', ');
    const [oldRows]: any = await pool.query(
      `SELECT ${selectFields}, ${CAMPOS_RESERVA} FROM app_fd_plantilla_cotizacion WHERE id = ?`,
      [itemId]
    );
    const itemAntes = oldRows.length > 0 ? oldRows[0] : null;
    const oldData = itemAntes || {};

    const allUpdateFields = [...updateFields, 'modifiedBy', 'modifiedByName'];
    const setClause = allUpdateFields.map(field => `${field} = ?`).join(', ');
    const values = [
      ...updateFields.map(field => fieldsToUpdate[field]),
      userEmail,
      userName,
      itemId
    ];

    const query = `
      UPDATE app_fd_plantilla_cotizacion
      SET ${setClause}, dateModified = NOW()
      WHERE id = ?
    `;

    await pool.query(query, values);

    const calculatedFields = ['c_subtotal', 'c_total', 'c_descuento_val', 'c_val_iva'];

    try {
      await ensureLogTable(pool);
      for (const field of updateFields) {
        if (calculatedFields.includes(field)) continue;
        const oldVal = String(oldData[field] ?? '');
        const newVal = String(fieldsToUpdate[field] ?? '');
        if (oldVal !== newVal) {
          await insertLog(pool, itemId, 'update', field, oldVal, newVal, userEmail, userName);
        }
      }
    } catch (logErr) {
      console.warn('Error al registrar log (no crítico):', logErr);
    }

    const reservas = await sincronizarReservasTrasCambioDeItem({
      cotizacionId: itemAntes?.c_fk,
      antes: itemAntes,
      despues: itemAntes ? { ...itemAntes, ...fieldsToUpdate } : null,
      campos: updateFields,
      usuario: userName,
    });

    return NextResponse.json({
      success: true,
      message: "Item actualizado correctamente",
      ...reservas
    });

  } catch (err: any) {
    console.error(`/api/agendas-asesorias/plantilla/${(await params).id} PUT error:`, err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: cotizacionId } = await params;

    if (!cotizacionId) {
      return NextResponse.json({ error: true, message: "ID de cotización es requerido" }, { status: 400 });
    }

    const pool = getDbPool();

    const query = `
      SELECT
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
        c_id_alegra,
        c_ppp,
        c_ts,
        c_subtotal
      FROM app_fd_plantilla_cotizacion
      WHERE c_fk = ?
      ORDER BY dateCreated ASC
    `;

    const [rows] = await pool.query(query, [cotizacionId]);

    return NextResponse.json({
      data: rows,
      error: false
    });

  } catch (err: any) {
    console.error(`/api/agendas-asesorias/plantilla/${(await params).id} error:`, err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
