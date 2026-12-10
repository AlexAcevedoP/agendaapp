import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { asegurarEsquemaRecurrentes } from "@/lib/pagos-recurrentes-db";

let migrated = false;
async function ensureColumns(pool: any) {
  if (migrated) return;
  try {
    await pool.query(`ALTER TABLE payments ADD COLUMN sort_order INT DEFAULT 0`);
  } catch {}
  try {
    await pool.query(`ALTER TABLE payments ADD COLUMN estado VARCHAR(20) DEFAULT ''`);
  } catch {}
  try {
    await pool.query(`ALTER TABLE payments MODIFY COLUMN section_id INT NULL DEFAULT NULL`);
  } catch {}
  try {
    await pool.query(`ALTER TABLE payments ADD COLUMN deleted_at DATETIME NULL DEFAULT NULL`);
  } catch {}
  try {
    await pool.query(`ALTER TABLE payment_sections ADD COLUMN sort_order INT DEFAULT 0`);
  } catch {}
  await asegurarEsquemaRecurrentes(pool);
  migrated = true;
}

export async function GET(req: Request) {
  try {
    const pool = getDbPool();
    await ensureColumns(pool);

    const url = new URL(req.url);
    const sectionFilter = url.searchParams.get("sectionId") || "all";
    const q = (url.searchParams.get("q") || "").trim();

    const whereParts: string[] = [];
    const params: any[] = [];

    whereParts.push("p.deleted_at IS NULL");

    const currentYear = new Date().getFullYear();
    whereParts.push("YEAR(p.created_at) = ?");
    params.push(currentYear);

    if (sectionFilter && sectionFilter !== "all") {
      whereParts.push("p.section_id = ?");
      params.push(Number(sectionFilter));
    }

    if (q) {
      const like = `%${q}%`;
      whereParts.push(`(
        p.banco LIKE ? OR p.identificacion LIKE ? OR p.entidad_bancaria LIKE ? OR
        p.numero_cuenta LIKE ? OR p.fecha_pago LIKE ? OR p.proveedor LIKE ? OR
        p.observaciones LIKE ? OR p.banco_destino LIKE ? OR p.doc_contable LIKE ? OR
        p.aprobado LIKE ? OR p.subir_drive LIKE ? OR s.date_label LIKE ?
      )`);
      params.push(like, like, like, like, like, like, like, like, like, like, like, like);
    }

    const where = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";

    const [rows]: any = await pool.query(
      `SELECT p.id,
              p.section_id AS sectionId,
              COALESCE(s.date_label, '') AS sectionLabel,
              p.banco,
              p.identificacion,
              p.entidad_bancaria,
              p.tipo_cuenta,
              p.numero_cuenta,
              p.fecha_pago AS fechaPago,
              p.proveedor,
              p.observaciones,
              p.banco_destino AS bancoDestino,
              p.valor_factura AS valorFactura,
              p.subir_drive AS subirDrive,
              p.doc_contable AS docContable,
              p.retencion,
              p.valor_final AS valorFinal,
              p.valor_pagado AS valorPagado,
              p.aprobado,
              p.aprobado_color AS aprobadoColor,
              p.aprobado_comentario AS aprobadoComentario,
              p.group_id AS groupId,
              g.name AS groupName,
              g.color AS groupColor,
              COALESCE(p.sort_order, 0) AS sortOrder,
              COALESCE(p.estado, '') AS estado,
              p.recurrence_id AS recurrenceId,
              p.created_at AS createdAt,
              p.updated_at AS updatedAt
       FROM payments p
       LEFT JOIN payment_sections s ON s.id = p.section_id
       LEFT JOIN payment_groups g ON g.id = p.group_id
       ${where}
       ORDER BY p.sort_order ASC, p.id DESC`,
      params
    );

    const [sections]: any = await pool.query(
      `SELECT s.id, s.date_label AS dateLabel, COALESCE(s.sort_order, 0) AS sortOrder
       FROM payment_sections s
       ORDER BY s.sort_order ASC, s.id DESC`
    );

    return NextResponse.json({ data: rows, sections });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
