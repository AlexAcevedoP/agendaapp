import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: cotizacionId } = await params;
    const pool = getDbPool();

    console.log('🔍 Buscando cotización con ID:', cotizacionId);

    const query = `
      SELECT id, c_id_cot, c_id_cot1 
      FROM app_fd_sol_cot_service 
      WHERE c_id_cot = ? OR c_id_cot1 = ? OR id = ?
      LIMIT 5
    `;

    const result = await pool.query(query, [cotizacionId, cotizacionId, cotizacionId]);

    console.log('📊 Resultados encontrados:', result);

    const likeQuery = `
      SELECT id, c_id_cot, c_id_cot1 
      FROM app_fd_sol_cot_service 
      WHERE c_id_cot LIKE ? OR c_id_cot1 LIKE ? OR id LIKE ?
      LIMIT 10
    `;

    const likeResult = await pool.query(likeQuery, [`%${cotizacionId}%`, `%${cotizacionId}%`, `%${cotizacionId}%`]);

    console.log('📊 Resultados con LIKE:', likeResult);

    return NextResponse.json({
      success: true,
      exactMatch: result,
      likeMatch: likeResult,
      searchId: cotizacionId
    });

  } catch (err: any) {
    console.error('❌ Error en debug:', err);
    return NextResponse.json({ 
      error: true, 
      message: err.message 
    }, { status: 500 });
  }
}
