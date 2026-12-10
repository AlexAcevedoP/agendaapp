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
    const { c_cantidad_participantes } = body;

    if (typeof c_cantidad_participantes !== 'string') {
      return NextResponse.json(
        { error: true, message: "Cantidad de participantes must be a string" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const query = `
      UPDATE app_fd_sol_cot_service
      SET c_cantidad_participantes = ?
      WHERE id = ?
    `;

    await pool.query(query, [c_cantidad_participantes, cotId]);

    return NextResponse.json({ 
      success: true, 
      message: "Cantidad de participantes updated successfully",
      c_cantidad_participantes
    });
  } catch (err: any) {
    console.error("/api/agendas-asesorias/cantidad-participantes/[id] error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
