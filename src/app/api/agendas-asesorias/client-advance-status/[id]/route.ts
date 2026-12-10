import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotizacionId } = await params;
    const pool = await getDbPool();

    const query = `
      SELECT c_advance_status 
      FROM app_fd_sol_cot_client 
      WHERE id = ?
    `;

    const [rows] = await pool.execute(query, [cotizacionId]);
    const clients = rows as any[];

    if (clients.length === 0) {
      return NextResponse.json({ 
        error: 'Cliente no encontrado',
        message: 'No se encontró un cliente para esta cotización'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        c_advance_status: clients[0].c_advance_status || 'no_recibido'
      }
    });

  } catch (error) {
    console.error('Error al obtener estado de anticipo:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudo obtener el estado del anticipo'
    }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotizacionId } = await params;
    const body = await request.json();
    const { c_advance_status } = body;

    if (!c_advance_status || !['no_recibido', 'recibido'].includes(c_advance_status)) {
      return NextResponse.json({
        error: 'Datos inválidos',
        message: 'El estado del anticipo debe ser "no_recibido" o "recibido"'
      }, { status: 400 });
    }

    const pool = await getDbPool();

    const query = `
      UPDATE app_fd_sol_cot_client 
      SET c_advance_status = ?, 
          dateModified = NOW(),
          modifiedBy = 'admin',
          modifiedByName = 'System Update'
      WHERE id = ?
    `;

    const [result] = await pool.execute(query, [c_advance_status, cotizacionId]);

    if ((result as any).affectedRows === 0) {
      return NextResponse.json({
        error: 'Cliente no encontrado',
        message: 'No se encontró un cliente para esta cotización'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Estado de anticipo actualizado correctamente',
      data: {
        c_advance_status: c_advance_status,
        cotizacionId: cotizacionId
      }
    });

  } catch (error) {
    console.error('Error al actualizar estado de anticipo:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudo actualizar el estado del anticipo'
    }, { status: 500 });
  }
}
