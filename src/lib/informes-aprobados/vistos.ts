import type { Pool } from "mysql2/promise";
import { getDbPool } from "@/lib/db";
import type { NuevosInformesAprobados } from "./tipos";

let tablaLista: Promise<void> | null = null;

function asegurarTabla(pool: Pool): Promise<void> {
  if (!tablaLista) {
    tablaLista = pool
      .query(`
        CREATE TABLE IF NOT EXISTS candelario_informes_aprobados_vistos (
          email VARCHAR(255) NOT NULL PRIMARY KEY,
          visto_en DATETIME NOT NULL,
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

async function vistoPor(pool: Pool, email: string): Promise<Date | null> {
  try {
    const [filas] = await pool.query(
      `SELECT visto_en FROM candelario_informes_aprobados_vistos WHERE email = ?`,
      [email]
    );
    const crudo = (filas as { visto_en: Date | string | null }[])[0]?.visto_en;
    const visto = crudo ? new Date(crudo) : null;
    return visto && !Number.isNaN(visto.getTime()) ? visto : null;
  } catch (error) {
    if (faltaLaTabla(error)) return null;
    throw error;
  }
}

export async function nuevosInformesAprobados(email: string): Promise<NuevosInformesAprobados> {
  const pool = getDbPool();
  const visto = await vistoPor(pool, email);
  if (!visto) return { nuevos: 0, vistoEn: null };

  try {
    const [filas] = await pool.query(
      `SELECT COUNT(*) AS nuevos
         FROM candelario_informes_confirmacion
        WHERE confirmado = 1
          AND confirmado_en > ?
          AND LOWER(COALESCE(confirmado_por_email, '')) <> ?`,
      [visto, email]
    );
    const nuevos = Number((filas as { nuevos: unknown }[])[0]?.nuevos) || 0;
    return { nuevos, vistoEn: visto.toISOString() };
  } catch (error) {
    if (faltaLaTabla(error)) return { nuevos: 0, vistoEn: visto.toISOString() };
    throw error;
  }
}

export async function marcarInformesAprobadosVistos(email: string): Promise<void> {
  const pool = getDbPool();
  await asegurarTabla(pool);
  await pool.query(
    `INSERT INTO candelario_informes_aprobados_vistos (email, visto_en)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE visto_en = GREATEST(visto_en, VALUES(visto_en))`,
    [email, new Date()]
  );
}
