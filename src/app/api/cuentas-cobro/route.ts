import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureCortesSchema } from "@/lib/migrations/cortes";
import { conTotalPagar } from "@/lib/cuentas-cobro-total";
import { sqlVisibleEnCuentasDeCobro } from "@/lib/rutas-cobros";

export async function GET(req: Request) {
  try {
    const pool = getDbPool();
    await ensureCortesSchema();

    const url = new URL(req.url);
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const pageSize = Math.max(1, Math.min(50, Number(url.searchParams.get("pageSize")) || 20));
    const offset = (page - 1) * pageSize;
    const q = (url.searchParams.get("q") || "").trim();
    const ccStatus = url.searchParams.get("c_cc_status");
    const payStatus = url.searchParams.get("c_pay_status");
    const dateFrom = (url.searchParams.get("dateFrom") || "").trim();
    const dateTo = (url.searchParams.get("dateTo") || "").trim();
    const corteId = url.searchParams.get("corte_id");
    const controlStatus = url.searchParams.get("control_status");

    const whereParts: string[] = [sqlVisibleEnCuentasDeCobro("cc")];
    const params: any[] = [];

    if (q) {
      const like = `%${q}%`;
      whereParts.push(`(cc.id LIKE ? OR cc.createdByName LIKE ? OR cc.c_email LIKE ?)`);
      params.push(like, like, like);
    }

    if (ccStatus === 'true') {
      whereParts.push(`(
        CAST(cc.c_cc_status AS UNSIGNED) = 1
        OR TRIM(LOWER(cc.c_cc_status)) IN ('1','true','si','sí','aprobado')
      )`);
    } else if (ccStatus === 'false') {
      whereParts.push(`NOT (
        CAST(cc.c_cc_status AS UNSIGNED) = 1
        OR TRIM(LOWER(cc.c_cc_status)) IN ('1','true','si','sí','aprobado')
      )`);
    }

    if (payStatus === 'true') {
      whereParts.push(`(
        CAST(cc.c_pay_status AS UNSIGNED) = 1
        OR TRIM(LOWER(cc.c_pay_status)) IN ('1','true','si','sí','pagado')
      )`);
    } else if (payStatus === 'false') {
      whereParts.push(`NOT (
        CAST(cc.c_pay_status AS UNSIGNED) = 1
        OR TRIM(LOWER(cc.c_pay_status)) IN ('1','true','si','sí','pagado')
      )`);
    }

    let corteIdsInRange: number[] = [];
    const hasDateFilter = !!(dateFrom || dateTo);
    const isCorteExplicit = corteId === 'none' || !!corteId;

    if (hasDateFilter && !isCorteExplicit) {
      const dateParts: string[] = [];
      const dateParams: any[] = [];
      if (dateFrom) {
        dateParts.push(`(cc.dateCreated >= ?)`);
        dateParams.push(`${dateFrom} 00:00:00`);
      }
      if (dateTo) {
        dateParts.push(`(cc.dateCreated <= ?)`);
        dateParams.push(`${dateTo} 23:59:59`);
      }
      const dateWhere = dateParts.length ? `WHERE ${dateParts.join(" AND ")}` : "";
      const [corteRows]: any = await pool.query(
        `SELECT DISTINCT cc.corte_id FROM app_fd_cuenta_cobro cc ${dateWhere} AND cc.corte_id IS NOT NULL`,
        dateParams
      );
      corteIdsInRange = (corteRows || []).map((r: any) => r.corte_id);

      if (corteIdsInRange.length > 0) {
        const placeholders = corteIdsInRange.map(() => '?').join(',');
        const dateConditions: string[] = [];
        if (dateFrom) {
          dateConditions.push(`cc.dateCreated >= ?`);
          params.push(`${dateFrom} 00:00:00`);
        }
        if (dateTo) {
          dateConditions.push(`cc.dateCreated <= ?`);
          params.push(`${dateTo} 23:59:59`);
        }
        whereParts.push(`((${dateConditions.join(" AND ")}) OR cc.corte_id IN (${placeholders}))`);
        params.push(...corteIdsInRange);
      } else {
        if (dateFrom) {
          whereParts.push(`(cc.dateCreated >= ?)`);
          params.push(`${dateFrom} 00:00:00`);
        }
        if (dateTo) {
          whereParts.push(`(cc.dateCreated <= ?)`);
          params.push(`${dateTo} 23:59:59`);
        }
      }
    } else if (hasDateFilter && isCorteExplicit) {} else {
      if (dateFrom) {
        whereParts.push(`(cc.dateCreated >= ?)`);
        params.push(`${dateFrom} 00:00:00`);
      }
      if (dateTo) {
        whereParts.push(`(cc.dateCreated <= ?)`);
        params.push(`${dateTo} 23:59:59`);
      }
    }

    if (corteId === 'none') {
      whereParts.push(`(cc.corte_id IS NULL)`);
    } else if (corteId) {
      whereParts.push(`(cc.corte_id = ?)`);
      params.push(Number(corteId));
    }

    if (controlStatus === 'in') {
      whereParts.push(`EXISTS (SELECT 1 FROM payments_control pc WHERE pc.cuenta_cobro_id = CAST(REPLACE(cc.id, 'CC-', '') AS UNSIGNED) AND pc.deleted_at IS NULL)`);
    } else if (controlStatus === 'out') {
      whereParts.push(`NOT EXISTS (SELECT 1 FROM payments_control pc WHERE pc.cuenta_cobro_id = CAST(REPLACE(cc.id, 'CC-', '') AS UNSIGNED) AND pc.deleted_at IS NULL)`);
    }

    const where = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";

    const [[{ total }]]: any = await pool.query(
      `SELECT COUNT(*) AS total FROM app_fd_cuenta_cobro cc LEFT JOIN cortes cor ON cor.id = cc.corte_id ${where}`,
      params
    );

    const [rows]: any = await pool.query(
      `SELECT
         cc.id,
         COALESCE(
           CONCAT(TRIM(ac.c_name), ' ', TRIM(ac.c_apellidos)),
           cc.createdByName
         ) AS createdByName,
         cc.dateCreated,
         cc.c_total,
         cc.c_extra_hour_value,
         cc.c_cc_status,
         cc.c_pay_status,
         cc.corte_id,
         cor.name AS corte_name
       FROM app_fd_cuenta_cobro cc
       LEFT JOIN cortes cor ON cor.id = cc.corte_id
       LEFT JOIN app_fd_alegra_contacts ac ON ac.c_id_alegra = cc.c_id_alegra
       ${where}
       ORDER BY CAST(SUBSTRING_INDEX(cc.id, '-', -1) AS UNSIGNED) DESC
       LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    const items = await conTotalPagar(pool, rows || []);

    return NextResponse.json({
      items,
      page,
      pageSize,
      total: total || 0,
      totalPages: Math.ceil((total || 0) / pageSize),
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
