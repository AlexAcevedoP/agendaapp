import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { cotizaciones } = body;

    if (!Array.isArray(cotizaciones) || cotizaciones.length === 0) {
      return NextResponse.json(
        { error: true, message: "Se requiere un array de cotizaciones" },
        { status: 400 }
      );
    }

    const pool = getDbPool();
    
    const placeholders = cotizaciones.map(() => '?').join(',');
    
    const selectQuery = `
      SELECT 
        c_id_cot,
        c_observaciones
      FROM app_fd_sol_cot
      WHERE c_id_cot IN (${placeholders})
    `;

    const [result] = await pool.query(selectQuery, cotizaciones);
    const dataArray = result as any[];

    const observaciones: Record<string, string> = {};
    dataArray.forEach(row => {
      observaciones[row.c_id_cot] = row.c_observaciones || '';
    });

    return NextResponse.json({
      success: true,
      observaciones
    });

  } catch (err: any) {
    console.error("/api/agendas-asesorias/observaciones/batch POST error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
