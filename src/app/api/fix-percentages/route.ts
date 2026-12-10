import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const pool = getDbPool();
    
    console.log('Verificando valores actuales en la base de datos...');
    const [rows] = await pool.query(
      'SELECT id, c_descuento, c_impuesto FROM app_fd_plantilla_cotizacion WHERE c_descuento > 1 OR c_impuesto > 1 LIMIT 50'
    );
    
    if ((rows as any[]).length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No se encontraron valores incorrectos (mayores a 1)',
        fixed: 0
      });
    }
    
    console.log('Valores incorrectos encontrados:', (rows as any[]).length);
    
    let fixedCount = 0;
    for (const row of rows as any[]) {
      const newDescuento = parseFloat(row.c_descuento) / 100;
      const newImpuesto = parseFloat(row.c_impuesto) / 100;
      
      await pool.query(
        'UPDATE app_fd_plantilla_cotizacion SET c_descuento = ?, c_impuesto = ? WHERE id = ?',
        [newDescuento.toString(), newImpuesto.toString(), row.id]
      );
      
      console.log(`Corregido ID ${row.id}: Descuento ${row.c_descuento} → ${newDescuento}, Impuesto ${row.c_impuesto} → ${newImpuesto}`);
      fixedCount++;
    }
    
    return NextResponse.json({
      success: true,
      message: `Se corrigieron ${fixedCount} registros exitosamente`,
      fixed: fixedCount
    });
    
  } catch (error: any) {
    console.error('Error al corregir porcentajes:', error);
    return NextResponse.json({ 
      success: false, 
      message: error.message 
    }, { status: 500 });
  }
}
