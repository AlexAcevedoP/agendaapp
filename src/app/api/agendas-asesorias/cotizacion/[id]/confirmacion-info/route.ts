import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { comentariosDeConfirmacion } from "@/lib/confirmacion-asesorias";
import { confirmacionesCliente } from "@/lib/confirmacion-cliente";

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotizacionId } = await params;

    if (!cotizacionId) {
      return NextResponse.json({ 
        success: false, 
        message: "ID de cotización es requerido" 
      }, { status: 400 });
    }

    const pool = getDbPool();

    const [rows] = await pool.execute(
      'SELECT c_confirmado_por, d_fecha_confirmacion, c_cot_status, c_confirmado_calendario FROM app_fd_sol_cot WHERE c_id_cot = ?',
      [cotizacionId]
    );

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ 
        success: false, 
        message: "Cotización no encontrada" 
      }, { status: 404 });
    }

    const cotizacionData = rows[0] as any;
    const comentarios = cotizacionData.c_confirmado_calendario === 'si'
      ? await comentariosDeConfirmacion(pool, [cotizacionId])
      : new Map<string, string>();
    const claveCliente = String(cotizacionId).trim().toUpperCase();
    const confirmacionCliente = (await confirmacionesCliente(pool, [claveCliente])).get(claveCliente) ?? null;

    return NextResponse.json({
      success: true,
      data: {
        confirmadoPor: cotizacionData.c_confirmado_por || null,
        fechaConfirmacion: cotizacionData.d_fecha_confirmacion ? 
          (typeof cotizacionData.d_fecha_confirmacion === 'string' 
            ? cotizacionData.d_fecha_confirmacion 
            : cotizacionData.d_fecha_confirmacion.toISOString()) : null,
        estadoAprobacion: cotizacionData.c_cot_status,
        confirmadoCalendario: cotizacionData.c_confirmado_calendario,
        comentario: comentarios.get(String(cotizacionId).trim().toUpperCase()) ?? null,
        confirmacionCliente,
      }
    });

  } catch (error) {
    console.error('Error al obtener información de confirmación:', error);
    return NextResponse.json({ 
      success: false, 
      message: "Error interno del servidor" 
    }, { status: 500 });
  }
}
