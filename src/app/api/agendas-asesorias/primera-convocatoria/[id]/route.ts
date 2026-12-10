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
    const { c_fecha_primera_convocatoria } = body;

    if (typeof c_fecha_primera_convocatoria !== 'string') {
      return NextResponse.json(
        { error: true, message: "Fecha de primera convocatoria must be a string" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const query = `
      UPDATE app_fd_sol_cot_service
      SET c_fecha_primera_convocatoria = ?
      WHERE id = ?
    `;

    await pool.query(query, [c_fecha_primera_convocatoria, cotId]);

    return NextResponse.json({ 
      success: true, 
      message: "Fecha de primera convocatoria updated successfully",
      c_fecha_primera_convocatoria
    });
  } catch (err: any) {
    console.error("/api/agendas-asesorias/primera-convocatoria/[id] error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
