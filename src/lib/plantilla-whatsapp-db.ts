import type { Pool, RowDataPacket } from "mysql2/promise";
import {
  MAX_PLANTILLA_WHATSAPP,
  PLANTILLA_AGENDA,
  normalizarPlantilla,
  variablesDesconocidas,
  type ConfigPlantilla,
} from "@/lib/plantilla-whatsapp";

export class ErrorPlantilla extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export interface PlantillaGuardada {
  texto: string;
  predeterminada: boolean;
  actualizadoPor: string | null;
  actualizadoEn: string | null;
}

let lista: Promise<void> | null = null;

function asegurarTablas(pool: Pool): Promise<void> {
  if (!lista) {
    lista = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS candelario_plantilla_whatsapp (
          id TINYINT NOT NULL PRIMARY KEY,
          texto TEXT NOT NULL,
          actualizado_por VARCHAR(255) NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS candelario_plantilla_whatsapp_historial (
          id INT AUTO_INCREMENT PRIMARY KEY,
          plantilla_id TINYINT NOT NULL DEFAULT 1,
          texto TEXT NULL,
          usuario VARCHAR(255) NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
      await pool.query(
        `ALTER TABLE candelario_plantilla_whatsapp_historial ADD COLUMN IF NOT EXISTS plantilla_id TINYINT NOT NULL DEFAULT 1 AFTER id`
      );
    })().catch((err) => {
      lista = null;
      throw err;
    });
  }
  return lista;
}

export async function leerPlantillaWhatsApp(pool: Pool, config: ConfigPlantilla = PLANTILLA_AGENDA): Promise<PlantillaGuardada> {
  await asegurarTablas(pool);
  const [filas] = await pool.query<RowDataPacket[]>(
    `SELECT texto, actualizado_por, updated_at FROM candelario_plantilla_whatsapp WHERE id = ?`,
    [config.id]
  );
  const fila = filas[0];
  if (!fila) return { texto: config.predeterminada, predeterminada: true, actualizadoPor: null, actualizadoEn: null };
  const texto = normalizarPlantilla(fila.texto);
  return {
    texto,
    predeterminada: texto === config.predeterminada,
    actualizadoPor: fila.actualizado_por ? String(fila.actualizado_por) : null,
    actualizadoEn: fila.updated_at ? new Date(fila.updated_at).toISOString() : null,
  };
}

export async function guardarPlantillaWhatsApp(
  pool: Pool,
  datos: { texto?: unknown; predeterminada?: unknown },
  usuario: string,
  config: ConfigPlantilla = PLANTILLA_AGENDA
): Promise<PlantillaGuardada> {
  const texto =
    datos.predeterminada === true ? config.predeterminada : normalizarPlantilla(datos.texto).replace(/\s+$/, "");
  if (!texto.trim()) throw new ErrorPlantilla("La plantilla no puede quedar vacía");
  if (texto.length > MAX_PLANTILLA_WHATSAPP) {
    throw new ErrorPlantilla(`La plantilla puede tener hasta ${MAX_PLANTILLA_WHATSAPP} caracteres`);
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(texto)) {
    throw new ErrorPlantilla("La plantilla tiene caracteres no válidos");
  }
  const desconocidas = variablesDesconocidas(texto, config.variables);
  if (desconocidas.length > 0) {
    throw new ErrorPlantilla(`No existe${desconocidas.length > 1 ? "n" : ""}: ${desconocidas.map((v) => `{${v}}`).join(", ")}`);
  }
  const antes = await leerPlantillaWhatsApp(pool, config);
  if (antes.texto === texto) return antes;
  await pool.query(
    `INSERT INTO candelario_plantilla_whatsapp (id, texto, actualizado_por) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE texto = VALUES(texto), actualizado_por = VALUES(actualizado_por)`,
    [config.id, texto, usuario]
  );
  try {
    await pool.query(`INSERT INTO candelario_plantilla_whatsapp_historial (plantilla_id, texto, usuario) VALUES (?, ?, ?)`, [
      config.id,
      texto,
      usuario,
    ]);
  } catch (err) {
    console.error("plantilla whatsapp: no se pudo guardar el historial:", err);
  }
  return leerPlantillaWhatsApp(pool, config);
}
