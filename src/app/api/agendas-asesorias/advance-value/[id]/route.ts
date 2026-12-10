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
      SELECT c_advance_value 
      FROM app_fd_recieve_advance 
      WHERE c_id_cot = ?
      ORDER BY dateCreated DESC
      LIMIT 1
    `;

    const [rows] = await pool.execute(query, [cotizacionId]);
    const advances = rows as any[];

    return NextResponse.json({
      success: true,
      data: {
        c_advance_value: advances.length > 0 ? advances[0].c_advance_value : 0
      }
    });

  } catch (error) {
    console.error('Error al obtener valor de anticipo:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudo obtener el valor del anticipo'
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
    const { c_advance_value } = body;

    if (c_advance_value === undefined || c_advance_value === null) {
      return NextResponse.json({
        error: 'Datos inválidos',
        message: 'El valor del anticipo es requerido'
      }, { status: 400 });
    }

    const pool = await getDbPool();

    const checkQuery = `
      SELECT id FROM app_fd_recieve_advance WHERE c_id_cot = ?
    `;
    
    const [existingRows] = await pool.execute(checkQuery, [cotizacionId]);
    const existing = existingRows as any[];

    if (existing.length > 0) {
      const updateQuery = `
        UPDATE app_fd_recieve_advance 
        SET c_advance_value = ?, 
            dateModified = NOW(),
            modifiedBy = 'admin',
            modifiedByName = 'System Update'
        WHERE c_id_cot = ?
      `;
      
      await pool.execute(updateQuery, [c_advance_value, cotizacionId]);
    } else {
      const insertQuery = `
        INSERT INTO app_fd_recieve_advance (
          id,
          dateCreated,
          dateModified,
          createdBy,
          createdByName,
          modifiedBy,
          modifiedByName,
          c_id_cot,
          c_advance_value
        ) VALUES (
          ?,
          NOW(),
          NOW(),
          'admin',
          'System Update',
          'admin',
          'System Update',
          ?,
          ?
        )
      `;
      
      const advanceId = `ADV-${cotizacionId}-${Date.now()}`;
      await pool.execute(insertQuery, [advanceId, cotizacionId, c_advance_value]);
    }

    return NextResponse.json({
      success: true,
      message: 'Valor de anticipo actualizado correctamente',
      data: {
        c_advance_value: c_advance_value,
        cotizacionId: cotizacionId
      }
    });

  } catch (error) {
    console.error('Error al actualizar valor de anticipo:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudo actualizar el valor del anticipo'
    }, { status: 500 });
  }
}
