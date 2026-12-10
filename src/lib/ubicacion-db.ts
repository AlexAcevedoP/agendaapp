import type { Pool, RowDataPacket } from "mysql2/promise";

import { coordenadasDeColumnas, enlacePunto, type Coordenadas } from "@/lib/ubicacion";

/**
 * Ubicaciones para ordenar a los operarios por cercanía al servicio.
 *
 * - `prestadores_ubicacion`: la que cada prestador registra en su perfil de
 *   Prestadores (Mi cuenta → General → Mi ubicación). La escribe Prestadores
 *   (`backend/src/pp-ubicacion/utils/ubicacion-db.ts`, MISMO DDL) y aquí solo
 *   se lee. Si todavía no existe, se trata como vacía.
 * - `servicios_ubicacion`: el punto del servicio que RH/logística confirma o
 *   pone en «Gestión de operarios». Si no hay, por defecto se usa la del
 *   cliente en Alegra.
 *
 * Respaldo para los dos: `c_latitud` / `c_longitud` del contacto de Alegra.
 */

export const DDL_PRESTADORES_UBICACION = `CREATE TABLE IF NOT EXISTS prestadores_ubicacion (
  contact_id VARCHAR(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  latitud DECIMAL(9,6) NOT NULL,
  longitud DECIMAL(9,6) NOT NULL,
  mapa_url VARCHAR(1000) NULL,
  fuente VARCHAR(20) NOT NULL COMMENT 'gps | enlace | coordenadas',
  precision_m INT UNSIGNED NULL COMMENT 'Solo con gps: el margen que reporta el celular',
  actualizada_at DATETIME NOT NULL COMMENT 'UTC',
  PRIMARY KEY (contact_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export const DDL_SERVICIOS_UBICACION = `CREATE TABLE IF NOT EXISTS servicios_ubicacion (
  cot_id VARCHAR(50) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  latitud DECIMAL(9,6) NOT NULL,
  longitud DECIMAL(9,6) NOT NULL,
  mapa_url VARCHAR(1000) NULL,
  fuente VARCHAR(20) NOT NULL COMMENT 'enlace | coordenadas | confirmada',
  actualizada_por VARCHAR(255) NOT NULL,
  actualizada_at DATETIME NOT NULL COMMENT 'UTC',
  PRIMARY KEY (cot_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let serviciosLista: Promise<void> | null = null;

const asegurarServicios = (pool: Pool): Promise<void> => {
  if (!serviciosLista) {
    serviciosLista = pool
      .query(DDL_SERVICIOS_UBICACION)
      .then(() => undefined)
      .catch((e) => {
        serviciosLista = null;
        throw e;
      });
  }
  return serviciosLista;
};

const esTablaInexistente = (e: unknown): boolean => {
  const err = e as { errno?: number; code?: string };
  return err?.errno === 1146 || err?.code === "ER_NO_SUCH_TABLE";
};

export const normalizarCot = (cot: string): string => {
  const s = cot.trim().toUpperCase();
  return s.startsWith("COT-") ? s : `COT-${s}`;
};

export type FuenteOperario = "perfil" | "alegra";

/**
 * Coordenadas de cada prestador: primero la del perfil de Prestadores y, si
 * no registró ninguna, la de su contacto en Alegra.
 */
export async function ubicacionesDePrestadores(
  pool: Pool,
  ids: string[]
): Promise<Map<string, { coordenadas: Coordenadas; fuente: FuenteOperario }>> {
  const mapa = new Map<string, { coordenadas: Coordenadas; fuente: FuenteOperario }>();
  const unicos = [...new Set(ids.filter(Boolean).map(String))];
  if (!unicos.length) return mapa;

  try {
    const [filas] = await pool.query<RowDataPacket[]>(
      "SELECT contact_id, latitud, longitud FROM prestadores_ubicacion WHERE contact_id IN (?)",
      [unicos]
    );
    for (const f of filas) {
      const c = coordenadasDeColumnas(f.latitud, f.longitud);
      if (c) mapa.set(String(f.contact_id), { coordenadas: c, fuente: "perfil" });
    }
  } catch (e) {
    if (!esTablaInexistente(e)) throw e;
  }

  const faltan = unicos.filter((id) => !mapa.has(id));
  if (faltan.length) {
    const [filas] = await pool.query<RowDataPacket[]>(
      "SELECT id, c_latitud, c_longitud FROM app_fd_alegra_contacts WHERE id IN (?)",
      [faltan]
    );
    for (const f of filas) {
      const c = coordenadasDeColumnas(f.c_latitud, f.c_longitud);
      if (c) mapa.set(String(f.id), { coordenadas: c, fuente: "alegra" });
    }
  }
  return mapa;
}

/**
 * - `vinculada`: RH/logística puso otro punto (enlace o coordenadas).
 * - `confirmada`: RH/logística confirmó la ubicación por defecto (la del
 *   cliente en Alegra); queda guardada tal como estaba al confirmar.
 * - `cliente`: la ubicación por defecto, sin confirmar.
 */
export type FuenteServicio = "vinculada" | "confirmada" | "cliente";

export interface UbicacionServicio {
  /** La dirección escrita del servicio (lugar del servicio o, si no hay, la del cliente). */
  direccion: string | null;
  /** `null` = no hay punto en el mapa: ni puesto por RH ni en Alegra. */
  coordenadas: Coordenadas | null;
  fuente: FuenteServicio | null;
  /** Solo con `vinculada` y si se pegó un enlace. */
  mapaUrl: string | null;
  actualizadaPor: string | null;
  /** ISO UTC; solo con `vinculada` o `confirmada`. */
  actualizadaAt: string | null;
  confirmadaEnRutas: { por: string | null; at: string } | null;
}

const texto = (v: unknown): string => String(v ?? "").trim();

async function confirmacionEnRutas(pool: Pool, cot: string): Promise<{ por: string | null; at: string } | null> {
  try {
    const [filas] = await pool.query<RowDataPacket[]>(
      `SELECT direccion_confirmada_por AS por, DATE_FORMAT(direccion_confirmada_at, '%Y-%m-%dT%H:%i:%sZ') AS at
       FROM rutas_paradas WHERE cot_id = ? AND direccion_confirmada_at IS NOT NULL
       ORDER BY direccion_confirmada_at ASC LIMIT 1`,
      [cot]
    );
    return filas[0] ? { por: filas[0].por ?? null, at: filas[0].at } : null;
  } catch (e) {
    if (!esTablaInexistente(e)) throw e;
    return null;
  }
}

const nombreCorto = (por: string | null): string | null =>
  por ? por.replace(/^logistica:/, "").split("@")[0] : null;

/** Siempre trae la dirección escrita y, si lo hay, el punto: el que se puso o, por defecto, el del cliente. */
export async function ubicacionDelServicio(pool: Pool, cotRaw: string): Promise<UbicacionServicio> {
  const cot = normalizarCot(cotRaw);
  const [datos] = await pool.query<RowDataPacket[]>(
    `SELECT s.c_direccion_lugar_del_servicio AS lugar, s.c_barrio_sector AS barrio, s.c_municipio AS municipio,
            c.c_direccion_ph_empresa AS direccion_cliente, c.c_id_alegra AS id_alegra
     FROM app_fd_sol_cot_service s
     LEFT JOIN app_fd_sol_cot_client c ON c.id = s.id
     WHERE s.id = ? LIMIT 1`,
    [cot]
  );
  const d = datos[0] ?? {};
  const lugar = texto(d.lugar);
  const direccion =
    (lugar ? [lugar, texto(d.barrio), texto(d.municipio)].filter(Boolean).join(", ") : texto(d.direccion_cliente)) ||
    null;
  const base: UbicacionServicio = {
    direccion,
    coordenadas: null,
    fuente: null,
    mapaUrl: null,
    actualizadaPor: null,
    actualizadaAt: null,
    confirmadaEnRutas: await confirmacionEnRutas(pool, cot),
  };

  try {
    const [filas] = await pool.query<RowDataPacket[]>(
      `SELECT latitud, longitud, mapa_url, fuente, actualizada_por,
              DATE_FORMAT(actualizada_at, '%Y-%m-%dT%H:%i:%sZ') AS actualizada_at
       FROM servicios_ubicacion WHERE cot_id = ? LIMIT 1`,
      [cot]
    );
    const f = filas[0];
    const c = f ? coordenadasDeColumnas(f.latitud, f.longitud) : null;
    if (f && c) {
      return {
        ...base,
        coordenadas: c,
        fuente: f.fuente === "confirmada" ? "confirmada" : "vinculada",
        mapaUrl: f.mapa_url ?? null,
        actualizadaPor: f.actualizada_por ?? null,
        actualizadaAt: f.actualizada_at ?? null,
      };
    }
  } catch (e) {
    if (!esTablaInexistente(e)) throw e;
  }

  const idAlegra = texto(d.id_alegra);
  if (!idAlegra) return base;
  const [contactos] = await pool.query<RowDataPacket[]>(
    "SELECT c_latitud, c_longitud FROM app_fd_alegra_contacts WHERE id = ? LIMIT 1",
    [idAlegra]
  );
  const c = contactos[0] ? coordenadasDeColumnas(contactos[0].c_latitud, contactos[0].c_longitud) : null;
  return c ? { ...base, coordenadas: c, fuente: "cliente" } : base;
}

export async function guardarUbicacionServicio(
  pool: Pool,
  cotRaw: string,
  u: { coordenadas: Coordenadas; mapaUrl: string | null; fuente: "enlace" | "coordenadas" | "confirmada" },
  por: string
): Promise<void> {
  await asegurarServicios(pool);
  await pool.query(
    `INSERT INTO servicios_ubicacion (cot_id, latitud, longitud, mapa_url, fuente, actualizada_por, actualizada_at)
     VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE latitud = VALUES(latitud), longitud = VALUES(longitud), mapa_url = VALUES(mapa_url),
       fuente = VALUES(fuente), actualizada_por = VALUES(actualizada_por), actualizada_at = VALUES(actualizada_at)`,
    [normalizarCot(cotRaw), u.coordenadas.lat, u.coordenadas.lng, u.mapaUrl, u.fuente, por.slice(0, 255)]
  );
}

export async function borrarUbicacionServicio(pool: Pool, cotRaw: string): Promise<void> {
  try {
    await pool.query("DELETE FROM servicios_ubicacion WHERE cot_id = ?", [normalizarCot(cotRaw)]);
  } catch (e) {
    if (!esTablaInexistente(e)) throw e;
  }
}

/** Lo que ve el panel del servicio: nunca las coordenadas sueltas, solo enlaces para abrir en Google Maps. */
export function respuestaServicio(u: UbicacionServicio) {
  const consulta = u.direccion ? (/colombia/i.test(u.direccion) ? u.direccion : `${u.direccion}, Colombia`) : null;
  return {
    fuente: u.fuente,
    direccion: u.direccion,
    /** El punto con el que se miden las distancias; `null` si no hay. */
    enlace: u.coordenadas ? u.mapaUrl ?? enlacePunto(u.coordenadas) : null,
    /** Buscar la dirección escrita en Google Maps (para copiar desde ahí el enlace del sitio). */
    busqueda: consulta ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}` : null,
    actualizadaPor: nombreCorto(u.actualizadaPor),
    actualizadaAt: u.actualizadaAt,
    confirmadaEnRutas: u.confirmadaEnRutas
      ? { por: nombreCorto(u.confirmadaEnRutas.por), at: u.confirmadaEnRutas.at }
      : null,
  };
}

export type RespuestaServicio = ReturnType<typeof respuestaServicio>;
