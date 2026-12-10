import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../lib/notify-programacion-pagos";
import { generarRecurrentesEnSeccion } from "@/lib/pagos-recurrentes-db";

export async function GET(req: Request) {
  try {
    const pool = getDbPool();
    const url = new URL(req.url);
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const pageSize = Math.max(1, Math.min(50, Number(url.searchParams.get("pageSize")) || 10));
    const offset = (page - 1) * pageSize;
    const q = (url.searchParams.get("q") || "").trim();
    const dateLabel = (url.searchParams.get("dateLabel") || "").trim();

    let total = 0;
    let sections: any[] = [];
    let payments: any[] = [];

    if (!q && !dateLabel) {
      const [[{ total: t }]]: any = await pool.query(`SELECT COUNT(*) AS total FROM payment_sections`);
      total = t;
      const [sec]: any = await pool.query(
        `SELECT id, date_label AS dateLabel, created_at AS createdAt, updated_at AS updatedAt
         FROM payment_sections
         ORDER BY id DESC
         LIMIT ? OFFSET ?`,
        [pageSize, offset]
      );
      sections = sec as any[];
      const sectionIds = sections.map((s) => s.id);
      const [pay]: any = sectionIds.length
        ? await pool.query(
            `SELECT p.id,
                    p.section_id AS sectionId,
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
                    p.created_at AS createdAt,
                    p.updated_at AS updatedAt
             FROM payments p
             LEFT JOIN payment_groups g ON g.id = p.group_id
             WHERE p.section_id IN (${sectionIds.map(() => '?').join(',')})
             ORDER BY p.id DESC`,
            sectionIds
          )
        : [[], undefined];
      payments = pay as any[];
    } else {
      const join = `FROM payment_sections s LEFT JOIN payments p ON p.section_id = s.id`;
      const whereParts: string[] = [];
      const params: any[] = [];
      if (dateLabel) {
        whereParts.push(`(s.date_label = ? OR p.fecha_pago = ?)`);
        params.push(dateLabel, dateLabel);
      }
      if (q) {
        const like = `%${q}%`;
        whereParts.push(`(
          s.date_label LIKE ?
          OR p.banco LIKE ?
          OR p.identificacion LIKE ?
          OR p.entidad_bancaria LIKE ?
          OR p.numero_cuenta LIKE ?
          OR p.fecha_pago LIKE ?
          OR p.proveedor LIKE ?
          OR p.observaciones LIKE ?
          OR p.banco_destino LIKE ?
          OR p.doc_contable LIKE ?
          OR p.aprobado LIKE ?
          OR p.aprobado_comentario LIKE ?
          OR p.subir_drive LIKE ?
        )`);
        params.push(like, like, like, like, like, like, like, like, like, like, like, like, like);
      }
      const where = whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '';

      const [[{ total: t }]]: any = await pool.query(
        `SELECT COUNT(DISTINCT s.id) AS total ${join} ${where}`,
        params
      );
      total = t || 0;

      const [rowsIds]: any = await pool.query(
        `SELECT DISTINCT s.id ${join} ${where} ORDER BY s.id DESC LIMIT ? OFFSET ?`,
        [...params, pageSize, offset]
      );
      const sectionIds = (rowsIds as any[]).map((r) => r.id);
      sections = sectionIds.length
        ? ((await pool.query(
            `SELECT id, date_label AS dateLabel, created_at AS createdAt, updated_at AS updatedAt
             FROM payment_sections
             WHERE id IN (${sectionIds.map(() => '?').join(',')})
             ORDER BY id DESC`,
            sectionIds
          ))[0] as any[])
        : [];
      const [pay]: any = sectionIds.length
        ? await pool.query(
            `SELECT p.id,
                    p.section_id AS sectionId,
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
                    p.created_at AS createdAt,
                    p.updated_at AS updatedAt
             FROM payments p
             LEFT JOIN payment_groups g ON g.id = p.group_id
             WHERE p.section_id IN (${sectionIds.map(() => '?').join(',')})
             ORDER BY p.id DESC`,
            sectionIds
          )
        : [[], undefined];
      payments = pay as any[];
    }

    const normalize = (s: any) => (s == null ? "" : String(s)).toLowerCase();
    const nq = normalize(q);
    const haveDate = !!dateLabel;

    const sectionsWithPayments = (sections as any[]).map((s: any) => {
      let ps = (payments as any[]).filter((p) => p.sectionId === s.id);
      if (q || dateLabel) {
        const titleMatch = haveDate ? normalize(s.dateLabel) === normalize(dateLabel) : true;
        let candidates: any[];
        if (haveDate) {
          const byFechaPago = ps.filter((p) => normalize(p.fechaPago) === normalize(dateLabel));
          candidates = titleMatch ? ps : byFechaPago;
        } else {
          candidates = ps;
        }
        if (nq) {
          const matchesText = (p: any) => {
            const text = [
              p.banco,
              p.identificacion,
              p.entidad_bancaria,
              p.numero_cuenta,
              p.fechaPago,
              p.proveedor,
              p.observaciones,
              p.bancoDestino,
              p.docContable,
              p.aprobado,
              p.aprobadoComentario,
              p.valorFactura,
              p.valorFinal,
              p.valorPagado,
              p.subirDrive,
            ]
              .map(normalize)
              .join(" • ");
            return text.includes(nq);
          };
          ps = candidates.filter(matchesText);
        } else if (haveDate && titleMatch && !nq) {
          ps = ps;
        } else {
          ps = candidates;
        }
      }
      return { ...s, payments: ps };
    }).filter((s: any) => Array.isArray(s.payments) && s.payments.length >= 0);

    return NextResponse.json({
      items: sectionsWithPayments,
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { dateLabel } = body as { dateLabel?: string };
    if (!dateLabel || !dateLabel.trim()) {
      return NextResponse.json({ error: "dateLabel es requerido" }, { status: 400 });
    }

    const pool = getDbPool();
    const [result]: any = await pool.query(
      `INSERT INTO payment_sections (date_label) VALUES (?)`,
      [dateLabel.trim()]
    );

    // Agrega solos los pagos recurrentes que vencen en el periodo de la nueva sección.
    let recurrentesCreados = 0;
    let errorRecurrentes = false;
    try {
      recurrentesCreados = (await generarRecurrentesEnSeccion(pool, Number(result.insertId))).creados;
    } catch (err) {
      errorRecurrentes = true;
      console.error("payment-sections: no se pudieron generar los recurrentes:", err);
    }

    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ id: result.insertId, dateLabel, recurrentesCreados, errorRecurrentes });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
