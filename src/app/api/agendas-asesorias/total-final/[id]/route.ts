import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: cotizacionId } = await params;
    const body = await req.json();
    const { totalFinal } = body;

    if (!cotizacionId || totalFinal === undefined) {
      return NextResponse.json({ 
        error: true, 
        message: "ID de cotización y total final son requeridos" 
      }, { status: 400 });
    }

    const pool = getDbPool();

    const query = `
      UPDATE app_fd_sol_cot_service 
      SET c_total_final = ?, dateModified = NOW(), modifiedBy = 'admin'
      WHERE id = ?
    `;

    await pool.query(query, [totalFinal.toString(), cotizacionId]);

    return NextResponse.json({
      success: true,
      message: "Total final actualizado correctamente",
      totalFinal: totalFinal
    });

  } catch (err: any) {
    console.error(`/api/agendas-asesorias/total-final/${(await params).id} error:`, err);
    return NextResponse.json({ 
      error: true, 
      message: err.message 
    }, { status: 500 });
  }
}
