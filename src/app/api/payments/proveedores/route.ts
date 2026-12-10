import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

/**
 * Proveedores usados antes, con los datos de su último pago con información útil
 * (cuenta, banco destino o valor). Alimenta el autocompletado de Programación de Pagos.
 */
export async function GET() {
  try {
    const pool = getDbPool();
    const [rows]: any = await pool.query(
      `SELECT TRIM(p.proveedor) AS proveedor,
              COALESCE(p.banco, '') AS banco,
              COALESCE(p.identificacion, '') AS identificacion,
              COALESCE(p.entidad_bancaria, '') AS entidad_bancaria,
              COALESCE(p.tipo_cuenta, '') AS tipo_cuenta,
              COALESCE(p.numero_cuenta, '') AS numero_cuenta,
              COALESCE(p.banco_destino, '') AS bancoDestino,
              COALESCE(p.observaciones, '') AS observaciones,
              COALESCE(p.valor_factura, 0) AS valorFactura,
              COALESCE(p.retencion, 0) AS retencion,
              COALESCE(p.fecha_pago, '') AS fechaPago,
              t.usos
       FROM payments p
       JOIN (
         SELECT COALESCE(
                  MAX(CASE WHEN COALESCE(numero_cuenta, '') <> '' OR COALESCE(banco_destino, '') <> ''
                             OR COALESCE(valor_factura, 0) <> 0 THEN id END),
                  MAX(id)
                ) AS id,
                COUNT(*) AS usos
         FROM payments
         WHERE deleted_at IS NULL AND TRIM(COALESCE(proveedor, '')) <> ''
         GROUP BY TRIM(proveedor)
       ) t ON t.id = p.id
       ORDER BY p.id DESC`
    );
    const data = (rows as any[]).map((r) => ({
      ...r,
      valorFactura: Number(r.valorFactura) || 0,
      retencion: Number(r.retencion) || 0,
      usos: Number(r.usos) || 0,
    }));
    return NextResponse.json({ data });
  } catch (e: any) {
    console.error("payments/proveedores:", e);
    return NextResponse.json({ error: "No se pudieron cargar los proveedores" }, { status: 500 });
  }
}
