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
    const { c_requiere_envio_informes } = body;

    if (typeof c_requiere_envio_informes !== 'string') {
      return NextResponse.json(
        { error: true, message: "Envío de informes must be a string" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const query = `
      UPDATE app_fd_sol_cot_service
      SET c_requiere_envio_informes = ?
      WHERE id = ?
    `;

    await pool.query(query, [c_requiere_envio_informes, cotId]);

    return NextResponse.json({ 
      success: true, 
      message: "Envío de informes updated successfully",
      c_requiere_envio_informes
    });
  } catch (err: any) {
    console.error("/api/agendas-asesorias/envio-informes/[id] error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
