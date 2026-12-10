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
    const { c_direccion_lugar_del_servicio } = body;

    if (typeof c_direccion_lugar_del_servicio !== 'string') {
      return NextResponse.json(
        { error: true, message: "Dirección del servicio must be a string" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const query = `
      UPDATE app_fd_sol_cot_service
      SET c_direccion_lugar_del_servicio = ?
      WHERE id = ?
    `;

    await pool.query(query, [c_direccion_lugar_del_servicio, cotId]);

    return NextResponse.json({
      success: true,
      message: "Dirección del servicio updated successfully",
      c_direccion_lugar_del_servicio
    });
  } catch (err: any) {
    console.error("/api/agendas-asesorias/direccion-servicio/[id] error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
