import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { conTotalPagar } from "@/lib/cuentas-cobro-total";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const pool = getDbPool();
    const { searchParams } = new URL(req.url);

    const section = searchParams.get("section") || "missing";
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const pageSize = Math.max(1, Math.min(100, Number(searchParams.get("pageSize")) || 20));
    const offset = (page - 1) * pageSize;

    if (section === "orphans") {
      const [[countRow]]: any = await pool.query(`
        SELECT COUNT(*) AS total
        FROM payments_control pc
        LEFT JOIN app_fd_cuenta_cobro c
          ON CAST(REGEXP_REPLACE(c.id, '[^0-9]', '') AS UNSIGNED) = pc.cuenta_cobro_id
        WHERE c.id IS NULL OR c.c_pay_status != 'true'
      `);
      const total = countRow?.total || 0;

      const [items]: any = await pool.query(`
        SELECT
          pc.id AS control_id,
          pc.cuenta_cobro_id,
          pc.alegra_bill_id,
          pc.alegra_bill_number,
          pc.prestador_nombre,
          pc.valor_total,
          pc.created_at,
          c.c_pay_status
        FROM payments_control pc
        LEFT JOIN app_fd_cuenta_cobro c
          ON CAST(REGEXP_REPLACE(c.id, '[^0-9]', '') AS UNSIGNED) = pc.cuenta_cobro_id
        WHERE c.id IS NULL
           OR c.c_pay_status != 'true'
        ORDER BY pc.created_at DESC
        LIMIT ? OFFSET ?
      `, [pageSize, offset]);

      return NextResponse.json({ section: "orphans", items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
    }

    const [[countRow]]: any = await pool.query(`
      SELECT COUNT(*) AS total
      FROM app_fd_cuenta_cobro c
      LEFT JOIN payments_control pc
        ON pc.cuenta_cobro_id = CAST(REGEXP_REPLACE(c.id, '[^0-9]', '') AS UNSIGNED)
      WHERE c.c_pay_status = 'true'
        AND pc.id IS NULL
        AND c.link_alegra IS NOT NULL
        AND c.link_alegra != ''
    `);
    const total = countRow?.total || 0;

    const [items]: any = await pool.query(`
      SELECT
        c.id,
        COALESCE(
          CONCAT(TRIM(ac.c_name), ' ', TRIM(ac.c_apellidos)),
          c.createdByName
        ) AS createdByName,
        c.dateCreated,
        c.c_total,
        c.c_extra_hour_value,
        c.link_alegra,
        c.c_id_alegra,
        c.corte_id,
        c.c_withhold,
        c.c_devolver,
        c.c_observations,
        c.c_documento,
        pm.c_bank_name,
        pm.c_account_type,
        pm.c_account_number
      FROM app_fd_cuenta_cobro c
      LEFT JOIN app_fd_alegra_contacts ac ON ac.c_id_alegra = c.c_id_alegra
      LEFT JOIN app_fd_payment_methods pm ON pm.id = c.c_payment_method
      LEFT JOIN payments_control pc
        ON pc.cuenta_cobro_id = CAST(REGEXP_REPLACE(c.id, '[^0-9]', '') AS UNSIGNED)
      WHERE c.c_pay_status = 'true'
        AND pc.id IS NULL
        AND c.link_alegra IS NOT NULL
        AND c.link_alegra != ''
      ORDER BY c.dateCreated DESC
      LIMIT ? OFFSET ?
    `, [pageSize, offset]);

    const itemsConTotal = await conTotalPagar(pool, items || []);

    return NextResponse.json({ section: "missing", items: itemsConTotal, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
  } catch (e: any) {
    console.error("Error en auditoría control-pagos:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const pool = getDbPool();
    const body = await req.json();
    const ids: string[] = Array.isArray(body.ids) ? body.ids : [];

    if (ids.length === 0) {
      return NextResponse.json({ error: "No se enviaron IDs" }, { status: 400 });
    }

    const results: { id: string; ok: boolean; error?: string }[] = [];

    for (const ccId of ids) {
      try {
        const [rows]: any = await pool.query(
          `SELECT
            c.id,
            COALESCE(
              CONCAT(TRIM(ac.c_name), ' ', TRIM(ac.c_apellidos)),
              c.createdByName
            ) AS createdByName,
            c.c_total,
            c.c_withhold,
            c.c_devolver,
            c.c_id_alegra,
            c.c_documento,
            c.c_observations,
            c.link_alegra,
            c.corte_id,
            c.dateCreated,
            pm.c_bank_name,
            pm.c_account_type,
            pm.c_account_number
          FROM app_fd_cuenta_cobro c
          LEFT JOIN app_fd_alegra_contacts ac ON ac.c_id_alegra = c.c_id_alegra
          LEFT JOIN app_fd_payment_methods pm ON pm.id = c.c_payment_method
          WHERE c.id = ? AND c.c_pay_status = 'true'
          LIMIT 1`,
          [ccId]
        );

        const cuenta = rows[0];
        if (!cuenta) {
          results.push({ id: ccId, ok: false, error: "No encontrada o no está pagada" });
          continue;
        }

        const numericId = parseInt(String(ccId).replace(/[^0-9]/g, ""), 10) || null;

        const [existing]: any = await pool.query(
          `SELECT id FROM payments_control WHERE cuenta_cobro_id = ?`,
          [numericId]
        );
        if (existing.length > 0) {
          results.push({ id: ccId, ok: false, error: "Ya existe en payments_control" });
          continue;
        }

        let alegraId = "";
        if (cuenta.link_alegra) {
          const match = cuenta.link_alegra.match(/\/id\/(\d+)/);
          if (match) alegraId = match[1];
        }

        const [services]: any = await pool.query(
          `SELECT DISTINCT c_nombre_ph_empresa FROM app_fd_con_cuentas_cobro WHERE c_fk = ? AND c_nombre_ph_empresa IS NOT NULL AND c_nombre_ph_empresa != ''`,
          [ccId]
        );
        const unidadStr = services.map((s: any) => s.c_nombre_ph_empresa?.trim()).filter(Boolean).join(", ");

        const fechaEnvio = cuenta.dateCreated
          ? new Date(cuenta.dateCreated).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0];

        await pool.query(
          `INSERT INTO payments_control (
            alegra_bill_id,
            cuenta_cobro_id,
            prestador_nombre,
            valor_total,
            fecha_envio,
            retencion_descuento,
            valor_devolver,
            entidad_bancaria,
            tipo_cuenta,
            numero_cuenta,
            unidad,
            observaciones,
            identificacion,
            corte_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            alegraId || `manual-${numericId}`,
            numericId,
            cuenta.createdByName || "",
            parseFloat(cuenta.c_total) || 0,
            fechaEnvio,
            parseFloat(cuenta.c_withhold) || 0,
            parseFloat(cuenta.c_devolver) || 0,
            cuenta.c_bank_name || "",
            cuenta.c_account_type || "",
            cuenta.c_account_number || "",
            unidadStr,
            cuenta.c_observations || "",
            cuenta.c_documento || "",
            cuenta.corte_id || null,
          ]
        );

        results.push({ id: ccId, ok: true });
      } catch (itemErr: any) {
        results.push({ id: ccId, ok: false, error: itemErr.message });
      }
    }

    const added = results.filter((r) => r.ok).length;
    const failed = results.filter((r) => !r.ok).length;

    return NextResponse.json({ added, failed, results });
  } catch (e: any) {
    console.error("Error en POST auditoría:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
