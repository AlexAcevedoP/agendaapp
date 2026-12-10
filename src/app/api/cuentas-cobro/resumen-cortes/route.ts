import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { horasExtrasJoin, totalConHorasExtrasSql } from "@/lib/cuentas-cobro-total";
import { sqlVisibleEnCuentasDeCobro } from "@/lib/rutas-cobros";

export async function GET() {
  try {
    const pool = getDbPool();
    const [rows]: any = await pool.query(
      `SELECT
         cor.id AS corte_id,
         cor.name AS corte_name,
         COUNT(*) AS total,
         SUM(CASE WHEN (
           CAST(cc.c_cc_status AS UNSIGNED) = 1
           OR TRIM(LOWER(cc.c_cc_status)) IN ('1','true','si','sí','aprobado')
         ) THEN 1 ELSE 0 END) AS aprobadas,
         SUM(CASE WHEN (
           CAST(cc.c_pay_status AS UNSIGNED) = 1
           OR TRIM(LOWER(cc.c_pay_status)) IN ('1','true','si','sí','pagado')
         ) THEN 1 ELSE 0 END) AS pagadas,
         SUM(${totalConHorasExtrasSql()}) AS valor_total,
         SUM(CASE WHEN pc.id IS NOT NULL THEN 1 ELSE 0 END) AS en_control,
         SUM(CASE WHEN pc.id IS NULL THEN 1 ELSE 0 END) AS sin_control
       FROM app_fd_cuenta_cobro cc
       INNER JOIN cortes cor ON cor.id = cc.corte_id
       ${horasExtrasJoin()}
       LEFT JOIN payments_control pc ON pc.cuenta_cobro_id = CAST(REPLACE(cc.id, 'CC-', '') AS UNSIGNED) AND pc.deleted_at IS NULL
       WHERE ${sqlVisibleEnCuentasDeCobro("cc")}
       GROUP BY cor.id, cor.name
       ORDER BY cor.id DESC`
    );

    const [[sinCorte]]: any = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN (
           CAST(c_cc_status AS UNSIGNED) = 1
           OR TRIM(LOWER(c_cc_status)) IN ('1','true','si','sí','aprobado')
         ) THEN 1 ELSE 0 END) AS aprobadas,
         SUM(CASE WHEN (
           CAST(c_pay_status AS UNSIGNED) = 1
           OR TRIM(LOWER(c_pay_status)) IN ('1','true','si','sí','pagado')
         ) THEN 1 ELSE 0 END) AS pagadas,
         SUM(${totalConHorasExtrasSql()}) AS valor_total,
         SUM(CASE WHEN pc.id IS NOT NULL THEN 1 ELSE 0 END) AS en_control,
         SUM(CASE WHEN pc.id IS NULL THEN 1 ELSE 0 END) AS sin_control
       FROM app_fd_cuenta_cobro cc
       ${horasExtrasJoin()}
       LEFT JOIN payments_control pc ON pc.cuenta_cobro_id = CAST(REPLACE(cc.id, 'CC-', '') AS UNSIGNED) AND pc.deleted_at IS NULL
       WHERE cc.corte_id IS NULL AND ${sqlVisibleEnCuentasDeCobro("cc")}`
    );

    return NextResponse.json({ cortes: rows || [], sinCorte });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
