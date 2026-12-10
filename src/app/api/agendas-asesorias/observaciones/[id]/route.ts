import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotId } = await params;
    const pool = getDbPool();

    const selectQuery = `
      SELECT 
        c_observaciones
      FROM app_fd_sol_cot
      WHERE c_id_cot = ?
    `;

    const [result] = await pool.query(selectQuery, [cotId]);
    const dataArray = result as any[];

    return NextResponse.json({
      success: true,
      observaciones: dataArray[0]?.c_observaciones || ''
    });

  } catch (err: any) {
    console.error("/api/agendas-asesorias/observaciones GET error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotId } = await params;
    const body = await req.json();

    const pool = getDbPool();

    const updateQuery = `
      UPDATE app_fd_sol_cot
      SET 
        c_observaciones = ?,
        dateModified = NOW(),
        modifiedByName = 'System Update'
      WHERE c_id_cot = ?
    `;

    const updateParams = [
      body.c_observaciones,
      cotId
    ];

    await pool.query(updateQuery, updateParams);

    const selectQuery = `
      SELECT 
        c_observaciones
      FROM app_fd_sol_cot
      WHERE c_id_cot = ?
    `;

    const [updatedData] = await pool.query(selectQuery, [cotId]);
    const dataArray = updatedData as any[];

    return NextResponse.json({
      success: true,
      observaciones: dataArray[0]?.c_observaciones || ''
    });

  } catch (err: any) {
    console.error("/api/agendas-asesorias/observaciones PUT error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
