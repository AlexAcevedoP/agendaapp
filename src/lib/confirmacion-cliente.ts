import type { Pool } from "mysql2/promise";
import { inputFechaHoraColombia } from "@/lib/hora-colombia";

export type ConfirmacionCliente = { por: string | null; fecha: string | null };

let tablaLista: Promise<void> | null = null;

function asegurarTabla(pool: Pool): Promise<void> {
  if (!tablaLista) {
    tablaLista = pool
      .query(`
        CREATE TABLE IF NOT EXISTS candelario_confirmacion_cliente (
          event_key VARCHAR(64) NOT NULL PRIMARY KEY,
          confirmado TINYINT(1) NOT NULL DEFAULT 0,
          por VARCHAR(255) NULL,
          email VARCHAR(255) NULL,
          fecha DATETIME NULL
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `)
      .then(() => undefined)
      .catch((err) => {
        tablaLista = null;
        throw err;
      });
  }
  return tablaLista;
}

const clave = (cotizacion: unknown) => String(cotizacion ?? "").trim().toUpperCase();

const ahoraColombia = () => `${inputFechaHoraColombia(new Date()).replace("T", " ")}:00`;

export async function confirmacionesCliente(pool: Pool, cotizaciones: string[]): Promise<Map<string, ConfirmacionCliente>> {
  const confirmaciones = new Map<string, ConfirmacionCliente>();
  const claves = Array.from(new Set(cotizaciones.map(clave).filter(Boolean)));
  if (claves.length === 0) return confirmaciones;
  try {
    const [filas]: any = await pool.query(
      `SELECT event_key, por, fecha FROM candelario_confirmacion_cliente WHERE confirmado = 1 AND event_key IN (?)`,
      [claves]
    );
    for (const fila of filas as any[]) {
      const fecha = fila.fecha instanceof Date ? fila.fecha.toISOString() : fila.fecha ? String(fila.fecha) : null;
      confirmaciones.set(clave(fila.event_key), { por: fila.por ?? null, fecha });
    }
  } catch (err: any) {
    if (err?.code !== "ER_NO_SUCH_TABLE") console.error("confirmacionesCliente:", err);
  }
  return confirmaciones;
}

export async function confirmarCliente(pool: Pool, cotizacion: string, nombre: string, email: string) {
  await asegurarTabla(pool);
  const key = clave(cotizacion);
  const fecha = ahoraColombia();
  const [actualizada]: any = await pool.query(
    `UPDATE candelario_confirmacion_cliente SET confirmado = 1, por = ?, email = ?, fecha = ? WHERE event_key = ? AND confirmado = 0`,
    [nombre, email, fecha, key]
  );
  let creada = actualizada.affectedRows > 0;
  if (!creada) {
    const [insertada]: any = await pool.query(
      `INSERT IGNORE INTO candelario_confirmacion_cliente (event_key, confirmado, por, email, fecha) VALUES (?, 1, ?, ?, ?)`,
      [key, nombre, email, fecha]
    );
    creada = insertada.affectedRows > 0;
  }
  const confirmacion = (await confirmacionesCliente(pool, [key])).get(key) ?? null;
  return { creada, confirmacion };
}

export async function deshacerConfirmacionCliente(pool: Pool, cotizacion: string, nombre: string, email: string) {
  await asegurarTabla(pool);
  const [resultado]: any = await pool.query(
    `UPDATE candelario_confirmacion_cliente SET confirmado = 0, por = ?, email = ?, fecha = ? WHERE event_key = ? AND confirmado = 1`,
    [nombre, email, ahoraColombia(), clave(cotizacion)]
  );
  return resultado.affectedRows > 0;
}
