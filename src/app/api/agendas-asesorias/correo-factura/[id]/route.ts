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
    const { c_correo_envia_factura } = body;

    if (typeof c_correo_envia_factura !== 'string') {
      return NextResponse.json(
        { error: true, message: "Correo de factura must be a string" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const query = `
      UPDATE app_fd_sol_cot_service
      SET c_correo_envia_factura = ?
      WHERE id = ?
    `;

    await pool.query(query, [c_correo_envia_factura, cotId]);

    return NextResponse.json({ 
      success: true, 
      message: "Correo de factura updated successfully",
      c_correo_envia_factura
    });
  } catch (err: any) {
    console.error("/api/agendas-asesorias/correo-factura/[id] error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
