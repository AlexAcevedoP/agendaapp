import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { distanciaKm } from "@/lib/ubicacion";
import { respuestaServicio, ubicacionDelServicio, ubicacionesDePrestadores } from "@/lib/ubicacion-db";

export const runtime = 'nodejs';

type FuncKey = 'registro' | 'sonido' | 'actas' | 'conexion' | 'virtual' | 'soporte' | 'conductor';

function normalizeFuncion(v?: string): FuncKey | undefined {
  const s = String(v || '').trim().toLowerCase();
  if (!s) return undefined;
  if (s === 'acta' || s === 'actas') return 'actas';
  if (s === 'conexión') return 'conexion';
  if (s === 'conexion') return 'conexion';
  if (s === 'registro' || s === 'sonido' || s === 'virtual' || s === 'soporte') return s as FuncKey;
  return undefined;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const nombre = (searchParams.get('nombre') || '').trim();
    const fecha = (searchParams.get('fecha') || '').trim();
    const hora = (searchParams.get('hora') || '').trim();
    const funcion = (searchParams.get('funcion') || '').trim();
    const funcionesRaw = (searchParams.get('funciones') || '').trim();
    // Con `cot`, los disponibles salen del más cercano al más lejano del servicio.
    const cot = (searchParams.get('cot') || '').trim();
    const limitRaw = Number(searchParams.get('limit') || '100');
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 && limitRaw <= 500 ? Math.floor(limitRaw) : 100;

    const pool = getDbPool();
    const servicio = cot ? await ubicacionDelServicio(pool, cot).catch((e) => {
      console.error('/api/candelario/personal ubicación del servicio:', e);
      return null;
    }) : null;

    const conds: string[] = ['z.c_fecha IS NULL', 'z.c_cot_number IS NULL'];
    const qParams: any[] = [];
    if (nombre) {
      conds.push('UPPER(tabla.c_full_name) LIKE ?');
      qParams.push(`%${nombre.toUpperCase()}%`);
    }
    if (fecha) {
      conds.push('tabla.fecha = ?');
      qParams.push(fecha);
    }

    const funcionesList = (funcionesRaw ? funcionesRaw.split(',') : [funcion])
      .map(s => s.trim())
      .filter(Boolean)
      .map(normalizeFuncion)
      .filter(Boolean) as FuncKey[];

    const funcionCols: Record<FuncKey, string> = {
      registro: 'tabla.c_registro_asistencia',
      sonido: 'tabla.c_operario_sonido',
      actas: 'tabla.c_actas',
      conexion: 'tabla.c_conexion',
      virtual: 'tabla.c_asamblea_virtual',
      soporte: 'tabla.c_soporte',
      conductor: 'tabla.c_conductor',
    };
    for (const f of funcionesList) {
      const col = funcionCols[f];
      if (col) conds.push(`UPPER(COALESCE(${col}, '')) = 'SI'`);
    }

    const sql = `
      SELECT
        tabla.id AS id,
        tabla.c_full_name AS c_c_full_name,
        tabla.c_nit AS c_documento,
        tabla.fecha AS c_fecha_primera_convocatoria,
        tabla.hora AS c_hora_primera_convocatoria,
        tabla.c_operario_sonido AS c_operario_sonido,
        tabla.c_registro_asistencia AS c_registro,
        tabla.c_asamblea_virtual AS c_asamblea_virtual,
        tabla.c_conexion AS c_conexion,
        tabla.c_actas AS c_actas,
        tabla.c_conductor AS c_conductor,
        tabla.c_soporte AS c_soporte,
        tabla.c_moto,
        tabla.c_coronita,
        tabla.c_casa,
        tabla.c_persona,
        tabla.c_persona_nueva,
        tabla.c_bolso,
        tabla.c_grabacion
      FROM (
        SELECT a.id,
               x.c_full_name,
               x.c_nit,
               a.c_operario_sonido,
               a.c_registro_asistencia,
               a.c_asamblea_virtual,
               a.c_conexion,
               a.c_actas,
               a.c_conductor,
               a.c_soporte,
               a.c_moto,
               a.c_coronita,
               a.c_casa,
               a.c_persona,
               a.c_persona_nueva,
               a.c_bolso,
               a.c_grabacion,
               LEFT(b.c_fecha, 10) AS fecha,
               RIGHT(b.c_fecha, 8) AS hora
        FROM app_fd_0_2_1_habilidades a
        INNER JOIN (
          SELECT c_id_alegra, c_fecha
          FROM app_fd_023_disponibilidad2
        ) b ON a.id = b.c_id_alegra
        INNER JOIN app_fd_alegra_contacts x ON a.id = x.id
      ) tabla
      LEFT JOIN app_fd_temporal z
        ON tabla.fecha = z.c_fecha
       AND tabla.c_full_name = z.c_c_full_name
       AND tabla.hora = z.c_hora
      ${conds.length ? 'WHERE ' + conds.join(' AND ') : ''}
      ORDER BY tabla.c_full_name ASC
      LIMIT ?
    `;
    // Para ordenar por cercanía hay que ver a todos antes de recortar.
    const punto = servicio?.coordenadas ?? null;
    qParams.push(punto ? 500 : limit);
    const [rows] = await pool.query(sql, qParams);
    const filas = rows as Record<string, any>[];

    if (!cot) return NextResponse.json({ ok: true, data: filas });

    // Al panel solo le llega la distancia: nunca las coordenadas del operario.
    const ubicaciones = await ubicacionesDePrestadores(pool, filas.map((f) => String(f.id))).catch((e) => {
      console.error('/api/candelario/personal ubicaciones:', e);
      return new Map();
    });
    const conDistancia = filas.map((f): Record<string, any> & { distancia_km: number | null } => {
      const u = ubicaciones.get(String(f.id));
      const km = punto && u ? distanciaKm(punto, u.coordenadas) : null;
      return {
        ...f,
        distancia_km: km === null ? null : Math.round(km * 10) / 10,
        ubicacion_fuente: u?.fuente ?? null,
      };
    });
    if (punto) {
      conDistancia.sort((a, b) => {
        if (a.distancia_km === null || b.distancia_km === null) {
          if (a.distancia_km !== b.distancia_km) return a.distancia_km === null ? 1 : -1;
        } else if (a.distancia_km !== b.distancia_km) {
          return a.distancia_km - b.distancia_km;
        }
        return String(a.c_c_full_name ?? '').localeCompare(String(b.c_c_full_name ?? ''), 'es');
      });
    }

    return NextResponse.json({
      ok: true,
      data: conDistancia.slice(0, limit),
      servicio: servicio ? respuestaServicio(servicio) : null,
    });
  } catch (err: any) {
    console.error('/api/candelario/personal GET error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
