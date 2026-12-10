import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { faseAplica, normalizarCot, type CoberturaServicio, type TipoParada } from "@/lib/rutas";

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
  const excluir = Number(body?.excluirRutaId);

  if (cots.length === 0) return NextResponse.json({ cobertura: {} });

  try {
    const pool = getDbPool();
    const params: any[] = [...cots];
    let filtroRuta = "";
    if (Number.isInteger(excluir) && excluir > 0) {
      filtroRuta = "AND r.id <> ?";
      params.push(excluir);
    }

    const [rows] = await pool.query(
      `SELECT p.cot_id, p.tipo, p.estado, p.entrega_estado, p.recogida_estado,
              r.id AS ruta_id, r.codigo, r.conductor_nombre, r.estado AS estado_ruta
       FROM rutas_paradas p
       JOIN rutas r ON r.id = p.ruta_id
       WHERE p.cot_id IN (${cots.map(() => "?").join(",")})
         AND r.estado <> 'cancelada'
         ${filtroRuta}
       ORDER BY r.fecha_inicio ASC, r.id ASC`,
      params
    );

    const cobertura: Record<string, CoberturaServicio> = {};
    for (const r of rows as any[]) {
      const cot = String(r.cot_id);
      const item = (cobertura[cot] ??= { entrega: [], recogida: [], cancelada: false });
      if (r.estado === "cancelada") {
        item.cancelada = true;
        continue;
      }
      const base = {
        ruta_id: Number(r.ruta_id),
        codigo: r.codigo ?? null,
        conductor_nombre: r.conductor_nombre ?? null,
        estado_ruta: String(r.estado_ruta),
      };
      const tipo = r.tipo as TipoParada;
      if (faseAplica(tipo, "entrega")) item.entrega.push({ ...base, estado: r.entrega_estado });
      if (faseAplica(tipo, "recogida")) item.recogida.push({ ...base, estado: r.recogida_estado });
    }

    return NextResponse.json({ cobertura });
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/cobertura POST error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
