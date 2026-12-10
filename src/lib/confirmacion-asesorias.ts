import type { Pool } from "mysql2/promise";

export const MAX_COMENTARIO_CONFIRMACION = 1000;

let tablaLista: Promise<void> | null = null;

function asegurarTabla(pool: Pool): Promise<void> {
  if (!tablaLista) {
    tablaLista = pool
      .query(`
        CREATE TABLE IF NOT EXISTS candelario_confirmacion_asesorias (
          event_key VARCHAR(64) NOT NULL PRIMARY KEY,
          comentario TEXT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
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

export function limpiarComentarioConfirmacion(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const texto = raw.trim().slice(0, MAX_COMENTARIO_CONFIRMACION).trim();
  return texto || null;
}

export async function guardarComentarioConfirmacion(pool: Pool, cotizacion: string, comentario: string | null) {
  await asegurarTabla(pool);
  await pool.query(
    `INSERT INTO candelario_confirmacion_asesorias (event_key, comentario)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE comentario = VALUES(comentario)`,
    [cotizacion.trim().toUpperCase(), comentario]
  );
}

export async function comentariosDeConfirmacion(pool: Pool, cotizaciones: string[]): Promise<Map<string, string>> {
  const comentarios = new Map<string, string>();
  const claves = Array.from(new Set(cotizaciones.map((c) => String(c || "").trim().toUpperCase()).filter(Boolean)));
  if (claves.length === 0) return comentarios;
  try {
    const [filas]: any = await pool.query(
      `SELECT event_key, comentario FROM candelario_confirmacion_asesorias
        WHERE event_key IN (?) AND comentario IS NOT NULL AND comentario <> ''`,
      [claves]
    );
    for (const fila of filas as any[]) {
      comentarios.set(String(fila.event_key).toUpperCase(), String(fila.comentario));
    }
  } catch (err: any) {
    if (err?.code !== "ER_NO_SUCH_TABLE") console.error("comentariosDeConfirmacion:", err);
  }
  return comentarios;
}
