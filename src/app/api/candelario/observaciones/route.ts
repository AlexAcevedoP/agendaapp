import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export async function PUT(request: NextRequest) {
  try {
    const { cotizacion, observaciones } = await request.json();

    if (!cotizacion) {
      return NextResponse.json(
        { error: 'Cotización es requerida' },
        { status: 400 }
      );
    }

    const pool = getDbPool();
    const connection = await pool.getConnection();

    try {
      const [result] = await connection.execute(
        'UPDATE app_fd_sol_cot SET c_observaciones = ? WHERE c_id_cot = ?',
        [observaciones || '', `COT-${cotizacion}`]
      );

      return NextResponse.json({
        success: true,
        message: 'Observaciones actualizadas correctamente',
        cotizacion,
        observaciones
      });

    } finally {
      connection.release();
    }

  } catch (error) {
    console.error('Error al actualizar observaciones:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const cotizacion = searchParams.get('cotizacion');

    if (!cotizacion) {
      return NextResponse.json(
        { error: 'Cotización es requerida' },
        { status: 400 }
      );
    }

    const pool = getDbPool();
    const connection = await pool.getConnection();

    try {
      const [rows] = await connection.execute(
        'SELECT c_observaciones FROM app_fd_sol_cot WHERE c_id_cot = ?',
        [`COT-${cotizacion}`]
      ) as any[];


      const observaciones = rows.length > 0 ? (rows[0].c_observaciones || '') : '';

      return NextResponse.json({
        success: true,
        cotizacion,
        observaciones
      });

    } finally {
      connection.release();
    }

  } catch (error) {
    console.error('Error al consultar observaciones:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}