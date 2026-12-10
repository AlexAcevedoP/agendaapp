import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotizacionId } = await params;
    const pool = await getDbPool();

    const query = `
      SELECT 
        id,
        c_nombre_dp as name,
        c_descripcion as descripcion,
        c_id_alegra as id_alegra,
        c_cantidad as cantidad,
        c_precio as precio,
        c_descuento as descuento,
        c_impuesto as impuesto,
        c_total as total,
        c_subtotal as subtotal,
        c_val_iva as val_iva,
        c_name as name_full
      FROM app_fd_plantilla_cotizacion 
      WHERE c_fk = ?
      ORDER BY dateCreated ASC
    `;

    const [rows] = await pool.execute(query, [cotizacionId]);
    const items = rows as any[];

    const transformedItems = items.map(item => ({
      id: item.id_alegra || item.id,
      description: item.name_full || item.name || item.descripcion,
      quantity: item.cantidad || 1,
      price: parseFloat(item.precio) || 0,
      discount: parseFloat(item.descuento) || 0,
      tax: parseFloat(item.impuesto) || 0,
      total: parseFloat(item.total) || 0,
      subtotal: parseFloat(item.subtotal) || 0
    }));

    return NextResponse.json({
      success: true,
      data: {
        data: transformedItems
      }
    });

  } catch (error) {
    console.error('Error al obtener items:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudieron obtener los items'
    }, { status: 500 });
  }
}
