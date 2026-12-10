import type { Pool } from "mysql2/promise";
import { getDbPool } from "@/lib/db";
import { normalizarCot } from "@/lib/rutas";

export interface EnvioInforme {
  enviadoPor: string;
  enviadoEn: string | null;
}

let tablaLista: Promise<void> | null = null;

function asegurarTabla(pool: Pool): Promise<void> {
  if (!tablaLista) {
    tablaLista = pool
      .query(`
        CREATE TABLE IF NOT EXISTS candelario_informes_enviados (
          event_key VARCHAR(64) NOT NULL PRIMARY KEY,
          enviado_por_email VARCHAR(255) NULL,
          enviado_por_nombre VARCHAR(255) NULL,
          enviado_en DATETIME NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `)
      .then(() => undefined)
      .catch((err) => {
        tablaLista = null;
        throw err;
      });
  }
  return tablaLista;
}

function faltaLaTabla(error: unknown): boolean {
  return (error as { code?: string })?.code === "ER_NO_SUCH_TABLE";
}

function envioDeFila(f: Record<string, unknown>): EnvioInforme {
  const en = f.enviado_en ? new Date(f.enviado_en as Date | string) : null;
  const nombre = String(f.enviado_por_nombre ?? "").trim() || String(f.enviado_por_email ?? "").trim();
  return {
    enviadoPor: nombre || "Sin nombre",
    enviadoEn: en && !Number.isNaN(en.getTime()) ? en.toISOString() : null,
  };
}

export async function enviosDeInformes(cotizacion?: string): Promise<Map<string, EnvioInforme>> {
  const envios = new Map<string, EnvioInforme>();
  try {
    const [filas] = await getDbPool().query(
      `SELECT event_key, enviado_por_email, enviado_por_nombre, enviado_en
         FROM candelario_informes_enviados${cotizacion ? " WHERE event_key = ?" : ""}`,
      cotizacion ? [cotizacion] : []
    );
    for (const f of filas as Record<string, unknown>[]) {
      const cot = normalizarCot(f.event_key);
      if (cot) envios.set(cot, envioDeFila(f));
    }
  } catch (error) {
    if (!faltaLaTabla(error)) throw error;
  }
  return envios;
}

export async function marcarInformeEnviado(
  cotizacion: string,
  usuario: { email: string; nombre: string | null }
): Promise<EnvioInforme> {
  const pool = getDbPool();
  await asegurarTabla(pool);
  await pool.query(
    `INSERT INTO candelario_informes_enviados (event_key, enviado_por_email, enviado_por_nombre, enviado_en)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE event_key = event_key`,
    [cotizacion, usuario.email, (usuario.nombre ?? usuario.email).slice(0, 255), new Date()]
  );
  return (await enviosDeInformes(cotizacion)).get(cotizacion) ?? { enviadoPor: usuario.nombre ?? usuario.email, enviadoEn: null };
}

export async function quitarInformeEnviado(cotizacion: string): Promise<void> {
  try {
    await getDbPool().query(`DELETE FROM candelario_informes_enviados WHERE event_key = ?`, [cotizacion]);
  } catch (error) {
    if (!faltaLaTabla(error)) throw error;
  }
}
