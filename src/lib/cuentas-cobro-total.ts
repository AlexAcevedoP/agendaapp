import type { Pool } from "mysql2/promise";

const numSql = (col: string) => `COALESCE(CAST(TRIM(${col}) AS DECIMAL(15,4)), 0)`;

export function toNum(v: any): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = parseFloat(String(v ?? "").trim());
  return Number.isFinite(n) ? n : 0;
}

export function totalConHorasExtras(
  cuenta: { c_total?: any; c_extra_hour_value?: any },
  horasExtras: number
): number {
  return toNum(cuenta.c_total) + horasExtras * toNum(cuenta.c_extra_hour_value);
}

export async function horasExtrasPorCuenta(pool: Pool, ids: string[]): Promise<Map<string, number>> {
  const unicos = Array.from(new Set(ids.filter(Boolean).map(String)));
  if (unicos.length === 0) return new Map();

  const placeholders = unicos.map(() => "?").join(",");
  const [rows]: any = await pool.query(
    `SELECT c_fk, SUM(${numSql("c_extra_hours")}) AS horas
       FROM app_fd_con_cuentas_cobro
      WHERE c_fk IN (${placeholders})
      GROUP BY c_fk`,
    unicos
  );

  return new Map((rows || []).map((r: any) => [String(r.c_fk), toNum(r.horas)]));
}

export async function conTotalPagar<T extends { id: string; c_total?: any; c_extra_hour_value?: any }>(
  pool: Pool,
  rows: T[]
): Promise<Array<T & { c_total_pagar: number }>> {
  const horas = await horasExtrasPorCuenta(pool, rows.map((r) => r.id));
  return rows.map((r) => ({
    ...r,
    c_total_pagar: totalConHorasExtras(r, horas.get(String(r.id)) || 0),
  }));
}

export const horasExtrasJoin = (ccAlias = "cc", alias = "he") => `
  LEFT JOIN (
    SELECT c_fk, SUM(${numSql("c_extra_hours")}) AS horas
    FROM app_fd_con_cuentas_cobro
    GROUP BY c_fk
  ) ${alias} ON ${alias}.c_fk = ${ccAlias}.id`;

export const totalConHorasExtrasSql = (ccAlias = "cc", alias = "he") =>
  `(${numSql(`${ccAlias}.c_total`)} + COALESCE(${alias}.horas, 0) * ${numSql(`${ccAlias}.c_extra_hour_value`)})`;
