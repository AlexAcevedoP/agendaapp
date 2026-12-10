import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const pageSizeParam = searchParams.get("pageSize");
    const pageParam = searchParams.get("page");
    const search = searchParams.get("search");
    const year = searchParams.get("year");

    const pageSize = Math.max(10, pageSizeParam ? Math.min(parseInt(pageSizeParam, 10), 2000) : 10);
    const page = Math.max(1, pageParam ? parseInt(pageParam, 10) : 1);

    const pool = getDbPool();

    let baseSelect = `
      SELECT
        MAX(a.id) as id,
        MAX(a.dateCreated) AS "FECHA COTIZACIÓN",
        a.c_id_cot AS COTIZACION,
        MAX(a.c_cot_status) AS ESTADO,
        MAX(a.c_approved_By) AS "APROBADO POR",
        MAX(b.c_fecha_primera_convocatoria) AS "PRIMER CONVOCATORIA",
        MAX(c.c_NIT_cliente) AS NIT,
        MAX(c.c_nombre_ph_empresa) AS "NOMBRE PH O EMPRESA",
        MAX(c.c_nombre_admin) AS "NOMBRE ADMIN",
        MAX(b.C_service_tags) AS "TAGS",
        MAX(b.c_eleccion_servicio) AS "SERVICIO",
        MAX(sig.c_sig_name) AS "AGENDADO POR",
        MAX(c.c_direccion_ph_empresa),
        MAX(d.c_address)
      FROM app_fd_sol_cot a
      INNER JOIN app_fd_sol_cot_service b
        ON a.c_id_cot = b.id
      INNER JOIN app_fd_sol_cot_client c
        ON a.c_id_cot = c.id
      LEFT JOIN app_fd_alegra_contacts d
        ON c.c_id_alegra = d.c_id_alegra
      LEFT JOIN app_fd_sig_cot sig
        ON sig.id = b.c_agendado_po
    `;

    let whereClause = "";
    let whereParams: any[] = [];

    switch (status) {
      case 'waiting':
        whereClause = "WHERE a.c_cot_status = 'waiting'";
        break;
      case 'not_approved':
        whereClause = "WHERE a.c_cot_status = 'not_approved'";
        break;
      case 'approved':
        whereClause = "WHERE a.c_cot_status = 'approved'";
        break;
      default:
        whereClause = "WHERE a.c_cot_status IN ('waiting', 'not_approved', 'approved')";
    }

    if (search) {
      const searchRaw = String(search).trim();
      const searchNum = searchRaw.replace(/[^0-9]/g, '');
      
      if (searchNum) {
        const searchCondition = ` AND (
          a.c_id_cot LIKE ? OR
          REPLACE(a.c_id_cot, ' ', '') LIKE ? OR
          REPLACE(REPLACE(a.c_id_cot, 'COT-', ''), 'COT', '') LIKE ?
        )`;
        whereClause += searchCondition;
        const likeParam = `%${searchNum}%`;
        whereParams.push(likeParam, likeParam, likeParam);
      } else {
        const searchCondition = ` AND (
          c.c_nombre_ph_empresa LIKE ?
        )`;
        whereClause += searchCondition;
        const searchParam = `%${searchRaw}%`;
        whereParams.push(searchParam);
      }
    }

    if (year) {
      const yearCondition = ` AND YEAR(a.dateCreated) = ?`;
      whereClause += yearCondition;
      whereParams.push(year);
    }

    const fullQuery = baseSelect + whereClause + " GROUP BY a.c_id_cot ORDER BY MAX(a.dateCreated) DESC";

    const countQuery = `
      SELECT COUNT(DISTINCT a.c_id_cot) AS total
      FROM app_fd_sol_cot a
      INNER JOIN app_fd_sol_cot_service b
        ON a.c_id_cot = b.id
      INNER JOIN app_fd_sol_cot_client c
        ON a.c_id_cot = c.id
      LEFT JOIN app_fd_alegra_contacts d
        ON c.c_id_alegra = d.c_id_alegra
      LEFT JOIN app_fd_sig_cot sig
        ON sig.id = b.c_agendado_po
      ${whereClause}
    `;
    const [countResult] = await pool.query(countQuery, whereParams);
    const total = Number((countResult as any)[0]?.total || 0);

    const offset = (page - 1) * pageSize;
    const dataQuery = fullQuery + ` LIMIT ? OFFSET ?`;
    const dataParams = [...whereParams, pageSize, offset];

    const [rows] = await pool.query(dataQuery, dataParams);

    const payload = {
      data: rows,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };

    return NextResponse.json(payload);
  } catch (err: any) {
    console.error("/api/agendas-asesorias error:", err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
