import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const pageParam = parseInt(url.searchParams.get("page") || "1", 10);
  const limitParam = parseInt(url.searchParams.get("limit") || "10", 10);
  const queryParam = url.searchParams.get("query") || url.searchParams.get("search") || "";
  const orderFieldParam = (url.searchParams.get("order_field") || "modified").toLowerCase();
  const orderDirectionParam = (url.searchParams.get("order_direction") || "DESC").toUpperCase();

  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const limit = Number.isFinite(limitParam) && limitParam > 0 && limitParam <= 100 ? limitParam : 10;
  const start = (page - 1) * limit;

  const orderFieldMap: Record<string, string> = {
    id: "id",
    name: "c_name",
    nit: "c_nit",
    email: "c_email",
    phone: "c_phone",
    city: "c_city",
    department: "c_department",
    created: "dateCreated",
    modified: "dateModified",
  };
  const orderByColumn = orderFieldMap[orderFieldParam] || orderFieldMap["modified"];
  const direction = orderDirectionParam === "ASC" ? "ASC" : "DESC";

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const whereClauses: string[] = [];
      const whereParams: any[] = [];

      whereClauses.push("is_deleted = 1");

      const nitNormalizedExpr = "REPLACE(REPLACE(REPLACE(IFNULL(c_nit,''), '.',''), '-',''), ' ','')";

      let relevancePrefix = "";
      const relevanceParams: any[] = [];

      const rawQuery = (queryParam || "").trim();
      if (rawQuery) {
        const tokens = rawQuery.split(/\s+/).filter(Boolean);
        const tokenClauses: string[] = [];
        for (const token of tokens) {
          const like = `%${token}%`;
          const digits = token.replace(/\D/g, "");
          const parts: string[] = [
            "id LIKE ?",
            "c_nit LIKE ?",
            "c_name LIKE ?",
            "c_apellidos LIKE ?",
            "c_full_name LIKE ?",
            "CONCAT_WS(' ', IFNULL(c_name,''), IFNULL(c_apellidos,'')) LIKE ?",
            "c_email LIKE ?",
            "c_phone LIKE ?",
            "c_city LIKE ?",
            "c_department LIKE ?",
            "c_address LIKE ?",
          ];
          const values: any[] = [like, like, like, like, like, like, like, like, like, like, like];

          if (digits.length >= 3) {
            parts.push(`${nitNormalizedExpr} LIKE ?`);
            values.push(`%${digits}%`);
            if (/^\d+$/.test(token)) {
              parts.push("id = ?");
              values.push(token);
            }
          }

          tokenClauses.push(`(${parts.join(" OR ")})`);
          whereParams.push(...values);
        }
        whereClauses.push(tokenClauses.join(" AND "));

        const digitsQ = rawQuery.replace(/\D/g, "");
        const startsLike = `${rawQuery}%`;
        relevancePrefix = `CASE
            WHEN id = ? THEN 0
            WHEN ${nitNormalizedExpr} = ? THEN 1
            WHEN c_email = ? THEN 2
            WHEN c_name LIKE ? THEN 3
            WHEN c_apellidos LIKE ? THEN 4
            WHEN c_full_name LIKE ? THEN 5
            ELSE 6
          END, `;
        relevanceParams.push(
          digitsQ || rawQuery,
          digitsQ || rawQuery,
          rawQuery,
          startsLike,
          startsLike,
          startsLike,
        );
      }

      const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

      const [countRows] = await connection.query(
        `SELECT COUNT(*) AS total FROM app_fd_alegra_contacts ${whereSql}`,
        whereParams,
      );
      const total = Array.isArray(countRows) && countRows.length > 0 ? Number((countRows as any)[0].total) : 0;

      const [rows] = await connection.query(
        `SELECT
          id,
          c_id_alegra,
          c_rol,
          c_name,
          c_apellidos,
          c_email,
          c_phone,
          c_address,
          c_city,
          c_department,
          c_nit,
          c_tipo_identificacion,
          c_kindofperson,
          c_full_name,
          c_fecha_nacimiento,
          c_prestador_servicios,
          c_latitud,
          c_longitud,
          dateCreated,
          dateModified
        FROM app_fd_alegra_contacts
        ${whereSql}
        ORDER BY ${relevancePrefix}${orderByColumn} ${direction}
        LIMIT ? OFFSET ?`,
        [...whereParams, ...relevanceParams, limit, start],
      );

      const items = Array.isArray(rows) ? rows : [];

      const headers = new Headers();
      headers.set("X-Total-Count", String(total));
      headers.set("X-Page", String(page));
      headers.set("X-Limit", String(limit));

      return new NextResponse(
        JSON.stringify({ items, total, page, limit }),
        { status: 200, headers },
      );
    } finally {
      try { await connection.release(); } catch {}
    }
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      {
        error: "Error consultando contactos en papelera",
        details: process.env.NODE_ENV === "development" ? err.message : undefined,
      },
      { status: 500 },
    );
  }
}
