import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const pool = getDbPool();

    const query = `
      SELECT 
        id,
        c_nombre as nombre,
        c_descripcion as descripcion,
        c_precio as precio,
        c_impuesto as impuesto,
        c_tipo as tipo,
        c_activo as activo
      FROM app_fd_productos_servicios 
      WHERE c_activo = 'active' 
        AND c_nombre IS NOT NULL
      ORDER BY c_nombre ASC
    `;

    const [rows] = await pool.query(query);

    const productosFormateados = (rows as any[]).map((item: any) => ({
      id: item.id,
      nombre: item.nombre,
      descripcion: item.descripcion || '',
      precio: item.precio || '0',
      impuesto: item.impuesto || '0',
      tipo: item.tipo || '',
      activo: item.activo || 'active'
    }));

    return NextResponse.json({
      data: productosFormateados,
      error: false
    });

  } catch (err: any) {
    console.error("GET /api/productos-servicios error:", err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
