import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export const runtime = 'nodejs';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cotId = await params.then(p => p.id);
    const body = await request.json();

    if (!cotId || !body.c_nombre_cotizante) {
      return NextResponse.json(
        { error: true, message: 'ID de cotización y nombre de cotizante son requeridos' },
        { status: 400 }
      );
    }

    const updateQuery = `
      UPDATE app_fd_sol_cot_service 
      SET c_nombre_cotizante = ?
      WHERE id = ?
    `;

    const updateParams = [
      body.c_nombre_cotizante,
      cotId
    ];

    const pool = getDbPool();
    await pool.query(updateQuery, updateParams);

    const selectQuery = `
      SELECT c_nombre_cotizante
      FROM app_fd_sol_cot_service
      WHERE id = ?
    `;

    const [updatedData] = await pool.query(selectQuery, [cotId]);
    const dataArray = updatedData as any[];

    return NextResponse.json({
      success: true,
      c_nombre_cotizante: dataArray[0]?.c_nombre_cotizante || ''
    });

  } catch (err: any) {
    console.error("/api/agendas-asesorias/nombre-cotizante PUT error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
