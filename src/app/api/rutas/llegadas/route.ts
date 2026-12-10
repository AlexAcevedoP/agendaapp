import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import {
  SELECT_PARADA,
  mapParadaRow,
  mapRutaRow,
  normalizarCot,
  type EquipoEnRuta,
  type LlegadaOficina,
} from "@/lib/rutas";

export const runtime = "nodejs";

const MAX_COTS = 500;

export async function POST(request: Request) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await request.json().catch(() => null);
  const crudos: unknown[] = Array.isArray(body?.cots) ? body.cots : [];
  const cots = Array.from(
    new Set(crudos.map((c) => normalizarCot(c)).filter((c): c is string => !!c))
  ).slice(0, MAX_COTS);

  if (cots.length === 0) return NextResponse.json({ llegadas: {}, enRuta: {} });

  try {
    const [rows] = await getDbPool().query(
      `SELECT ${SELECT_PARADA},
              r.codigo AS ruta_codigo,
              r.conductor_nombre AS ruta_conductor,
              DATE_FORMAT(r.finalizada_at, '%Y-%m-%dT%H:%i:%sZ') AS ruta_finalizada_at_utc
       FROM rutas_paradas p
       JOIN rutas r ON r.id = p.ruta_id
       WHERE p.cot_id IN (${cots.map(() => "?").join(",")})
         AND r.estado <> 'cancelada'
         AND r.finalizada_at IS NOT NULL
         AND p.tipo IN ('recogida', 'entrega_recogida')
         AND p.recogida_estado IN ('hecha', 'novedad')
       ORDER BY r.finalizada_at DESC, r.id DESC`,
      cots
    );

    const llegadas: Record<string, LlegadaOficina> = {};
    for (const fila of rows as any[]) {
      const cot = String(fila.cot_id);
      if (llegadas[cot]) continue;
      const parada = mapParadaRow(fila);
      llegadas[cot] = {
        ruta_id: Number(fila.ruta_id),
        codigo: fila.ruta_codigo ?? null,
        conductor_nombre: fila.ruta_conductor ?? null,
        finalizada_at: String(fila.ruta_finalizada_at_utc),
        recogida_at: parada.recogida.at,
        recogida_estado: parada.recogida.estado,
        detalle: parada.recogida.detalle,
      };
    }

    // La ruta que todavía no termina y lleva ese equipo: primero la que ya
    // arrancó, después la más reciente.
    const [abiertas] = await getDbPool().query(
      `SELECT ${SELECT_PARADA},
              p.estado AS parada_estado,
              r.codigo AS ruta_codigo,
              r.conductor_nombre AS ruta_conductor,
              r.estado AS ruta_estado,
              r.fecha_inicio AS ruta_fecha_inicio,
              DATE_FORMAT(r.iniciada_at, '%Y-%m-%dT%H:%i:%sZ') AS ruta_iniciada_at_utc
       FROM rutas_paradas p
       JOIN rutas r ON r.id = p.ruta_id
       WHERE p.cot_id IN (${cots.map(() => "?").join(",")})
         AND r.estado IN ('planeada', 'en_curso')
       ORDER BY (r.estado = 'en_curso') DESC, r.fecha_inicio DESC, r.id DESC`,
      cots
    );

    const enRuta: Record<string, EquipoEnRuta> = {};
    for (const fila of abiertas as any[]) {
      const cot = String(fila.cot_id);
      if (enRuta[cot]) continue;
      const parada = mapParadaRow(fila);
      enRuta[cot] = {
        ruta_id: Number(fila.ruta_id),
        codigo: fila.ruta_codigo ?? null,
        conductor_nombre: fila.ruta_conductor ?? null,
        estado: fila.ruta_estado === "en_curso" ? "en_curso" : "planeada",
        fecha_inicio: mapRutaRow({ fecha_inicio: fila.ruta_fecha_inicio, conductor_contact_id: "" }).fecha_inicio,
        iniciada_at: fila.ruta_iniciada_at_utc ?? null,
        tipo: parada.tipo,
        cancelada: fila.parada_estado === "cancelada",
        entrega_estado: parada.entrega.estado,
        entrega_at: parada.entrega.at,
        recogida_estado: parada.recogida.estado,
        recogida_at: parada.recogida.at,
      };
    }

    return NextResponse.json({ llegadas, enRuta });
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/llegadas POST error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
