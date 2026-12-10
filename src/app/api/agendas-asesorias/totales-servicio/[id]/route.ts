import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: cotizacionId } = await params;
    const body = await req.json();
    const { subtotal, iva, descuento, totalFinal } = body;

    console.log('🔍 PUT /api/agendas-asesorias/totales-servicio/', cotizacionId);
    console.log('📊 Datos recibidos:', { subtotal, iva, descuento, totalFinal });

    if (!cotizacionId) {
      return NextResponse.json({ 
        error: true, 
        message: "ID de cotización es requerido" 
      }, { status: 400 });
    }

    const pool = getDbPool();

    const updateFields = [];
    const updateValues = [];

    if (subtotal !== undefined) {
      updateFields.push('c_subtotal = ?');
      updateValues.push(subtotal.toString());
    }

    if (iva !== undefined) {
      updateFields.push('c_iva = ?');
      updateValues.push(iva.toString());
    }

    if (descuento !== undefined) {
      updateFields.push('c_descuento = ?');
      updateValues.push(descuento.toString());
    }

    if (totalFinal !== undefined) {
      updateFields.push('c_total_final = ?');
      updateValues.push(totalFinal.toString());
    }

    updateFields.push('dateModified = NOW()');
    updateFields.push('modifiedBy = ?');
    updateValues.push('admin');

    if (updateFields.length === 2) {
      return NextResponse.json({ 
        error: true, 
        message: "Al menos un campo (subtotal, iva, descuento, totalFinal) debe ser proporcionado" 
      }, { status: 400 });
    }

    const query = `
      UPDATE app_fd_sol_cot_service 
      SET ${updateFields.join(', ')}
      WHERE id = ?
    `;

    updateValues.push(cotizacionId);

    console.log('🔧 Query SQL:', query);
    console.log('📝 Valores:', updateValues);

    const result = await pool.query(query, updateValues);

    console.log('✅ Resultado de la consulta:', result);
    console.log('📈 Filas afectadas:', (result as any)[0]?.affectedRows || (result as any).affectedRows || 'No disponible');

    return NextResponse.json({
      success: true,
      message: "Totales del servicio actualizados correctamente",
      data: {
        subtotal,
        iva,
        descuento,
        totalFinal,
        affectedRows: (result as any)[0]?.affectedRows || (result as any).affectedRows || 'No disponible'
      }
    });

  } catch (err: any) {
    console.error('❌ Error en /api/agendas-asesorias/totales-servicio/', err);
    console.error('📋 Detalles del error:', {
      message: err.message,
      code: err.code,
      errno: err.errno,
      sqlState: err.sqlState,
      sqlMessage: err.sqlMessage
    });
    return NextResponse.json({ 
      error: true, 
      message: err.message 
    }, { status: 500 });
  }
}
