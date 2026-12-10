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
    const { c_correo_cotizante } = body;

    if (typeof c_correo_cotizante !== 'string') {
      return NextResponse.json(
        { error: true, message: "Correo cotizante must be a string" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const query = `
      UPDATE app_fd_sol_cot_service
      SET c_correo_cotizante = ?
      WHERE id = ?
    `;

    await pool.query(query, [c_correo_cotizante, cotId]);

    return NextResponse.json({ 
      success: true, 
      message: "Correo cotizante updated successfully",
      c_correo_cotizante
    });
  } catch (err: any) {
    console.error("/api/agendas-asesorias/correo-cotizante/[id] error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
