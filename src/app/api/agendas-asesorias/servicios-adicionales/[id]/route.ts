import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotId } = await params;
    const body = await req.json();

    const pool = getDbPool();

    const updateQuery = `
      UPDATE app_fd_sol_cot_service
      SET 
        c_sonido_qnty = ?,
        c_acta_qnty = ?,
        c_virtual_qnty = ?,
        c_registro_qnty = ?,
        c_conductor_qnty = ?,
        c_conexion_qnty = ?,
        c_soporte_qnty = ?,
        dateModified = NOW(),
        modifiedByName = 'System Update'
      WHERE id = ?
    `;

    const updateParams = [
      body.c_sonido_qnty || '0',
      body.c_acta_qnty || '0',
      body.c_virtual_qnty || '0',
      body.c_registro_qnty || '0',
      body.c_conductor_qnty || '0',
      body.c_conexion_qnty || '0',
      body.c_soporte_qnty || '0',
      cotId
    ];

    await pool.query(updateQuery, updateParams);

    const selectQuery = `
      SELECT 
        c_sonido_qnty,
        c_acta_qnty,
        c_virtual_qnty,
        c_registro_qnty,
        c_conductor_qnty,
        c_conexion_qnty,
        c_soporte_qnty
      FROM app_fd_sol_cot_service
      WHERE id = ?
    `;

    const [updatedData] = await pool.query(selectQuery, [cotId]);
    const dataArray = updatedData as any[];

    return NextResponse.json({
      success: true,
      servicios: dataArray[0] || {}
    });

  } catch (err: any) {
    console.error("/api/agendas-asesorias/servicios-adicionales PUT error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
