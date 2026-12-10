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

    if (!cotId || !body.c_agendado_po) {
      return NextResponse.json(
        { error: true, message: 'ID de cotización y cotizador son requeridos' },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const updateQuery = `
      UPDATE app_fd_sol_cot_service
      SET
        c_agendado_po = ?,
        dateModified = NOW(),
        modifiedByName = 'System Update'
      WHERE id = ?
    `;

    const [result] = await pool.query(updateQuery, [body.c_agendado_po, cotId]);

    if ((result as any).affectedRows === 0) {
      return NextResponse.json(
        { error: true, message: 'Cotización no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      c_agendado_po: body.c_agendado_po,
      createdByName: body.c_agendado_po
    });

  } catch (err: any) {
    console.error("/api/agendas-asesorias/cotizado-por PUT error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
