import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const pool = getDbPool();
    
    console.log('Verificando valores de impuestos en productos...');
    const [rows] = await pool.query(
      'SELECT id, c_nombre, c_impuesto FROM app_fd_productos_servicios WHERE c_impuesto > 1 LIMIT 20'
    );
    
    if ((rows as any[]).length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No se encontraron valores de impuesto incorrectos (mayores a 1) en productos',
        fixed: 0
      });
    }
    
    console.log('Valores de impuesto incorrectos encontrados en productos:', (rows as any[]).length);
    
    let fixedCount = 0;
    for (const row of rows as any[]) {
      const newImpuesto = parseFloat(row.c_impuesto) / 100;
      
      await pool.query(
        'UPDATE app_fd_productos_servicios SET c_impuesto = ? WHERE id = ?',
        [newImpuesto.toString(), row.id]
      );
      
      console.log(`Corregido producto ID ${row.id} (${row.c_nombre}): Impuesto ${row.c_impuesto} → ${newImpuesto}`);
      fixedCount++;
    }
    
    return NextResponse.json({
      success: true,
      message: `Se corrigieron ${fixedCount} productos con impuestos incorrectos`,
      fixed: fixedCount
    });
    
  } catch (error: any) {
    console.error('Error al corregir impuestos de productos:', error);
    return NextResponse.json({ 
      success: false, 
      message: error.message 
    }, { status: 500 });
  }
}
