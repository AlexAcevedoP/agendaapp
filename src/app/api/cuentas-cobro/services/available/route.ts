import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export async function GET(req: Request) {
  try {
    const pool = getDbPool();
    const url = new URL(req.url);
    const alegraId = (url.searchParams.get("c_id_alegra") || "").trim();
    const cuentaId = (url.searchParams.get("cuenta_id") || "").trim();
    const q = (url.searchParams.get("q") || "").trim();

    if (!alegraId || !cuentaId) {
      return NextResponse.json({ error: "c_id_alegra and cuenta_id are required" }, { status: 400 });
    }

    const whereParts: string[] = ["t.c_id_alegra = ?"];
    const params: any[] = [alegraId];

    if (q) {
      whereParts.push("(t.c_cot_number LIKE ? OR cl.c_nombre_ph_empresa LIKE ? OR t.c_funcion LIKE ?)");
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    params.push(cuentaId);

    const [rows]: any = await pool.query(
      `SELECT
         t.id AS temporal_id,
         t.c_cot_number,
         t.c_funcion,
         t.c_fecha,
         t.c_c_full_name,
         cl.c_nombre_ph_empresa
       FROM app_fd_temporal t
       LEFT JOIN app_fd_sol_cot_client cl ON cl.id = t.c_cot_number
       WHERE ${whereParts.join(" AND ")}
         AND NOT EXISTS (
           SELECT 1 FROM app_fd_con_cuentas_cobro s
           WHERE s.c_fk = ?
             AND UPPER(COALESCE(s.c_cot_number,'')) = UPPER(COALESCE(t.c_cot_number,''))
             AND UPPER(COALESCE(s.c_funcion,'')) = UPPER(COALESCE(t.c_funcion,''))
         )
       ORDER BY COALESCE(
         STR_TO_DATE(LEFT(t.c_fecha, 10), '%d-%m-%Y'),
         STR_TO_DATE(LEFT(t.c_fecha, 10), '%d/%m/%Y'),
         STR_TO_DATE(LEFT(t.c_fecha, 10), '%Y-%m-%d')
       ) DESC, t.dateCreated DESC
       LIMIT 50`,
      params
    );

    return NextResponse.json({ items: rows || [] });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
