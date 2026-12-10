import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../../lib/notify-programacion-pagos";

export async function GET() {
  try {
    const pool = getDbPool();
    const currentYear = new Date().getFullYear();

    const [rows]: any = await pool.query(
      `SELECT p.id,
              p.section_id AS sectionId,
              COALESCE(s.date_label, '') AS sectionLabel,
              p.banco,
              p.fecha_pago AS fechaPago,
              p.proveedor,
              p.observaciones,
              p.banco_destino AS bancoDestino,
              p.valor_factura AS valorFactura,
              p.subir_drive AS subirDrive,
              p.doc_contable AS docContable,
              p.retencion,
              p.valor_final AS valorFinal,
              p.aprobado,
              COALESCE(p.estado, '') AS estado,
              p.deleted_at AS deletedAt
       FROM payments p
       LEFT JOIN payment_sections s ON s.id = p.section_id
       WHERE p.deleted_at IS NOT NULL AND YEAR(p.created_at) = ?
       ORDER BY p.deleted_at DESC`,
      [currentYear]
    );

    return NextResponse.json({ data: rows });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, ids } = body as { action: "restore" | "permanentDelete"; ids: number[] };

    if (!ids || ids.length === 0) {
      return NextResponse.json({ error: "No ids provided" }, { status: 400 });
    }

    const pool = getDbPool();
    const placeholders = ids.map(() => "?").join(",");

    if (action === "restore") {
      await pool.query(
        `UPDATE payments SET deleted_at = NULL WHERE id IN (${placeholders})`,
        ids
      );
    } else if (action === "permanentDelete") {
      await pool.query(
        `DELETE FROM payments WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`,
        ids
      );
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
