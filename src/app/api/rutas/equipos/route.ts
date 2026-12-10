import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { normalizarCot } from "@/lib/rutas";
import { equiposPorCotizacion, type EquipoDeParada } from "@/lib/rutas-equipos";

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

  if (cots.length === 0) return NextResponse.json({ equipos: {} });

  const mapa = await equiposPorCotizacion(cots);
  const equipos: Record<string, EquipoDeParada[]> | null = mapa
    ? Object.fromEntries(cots.map((cot) => [cot, mapa.get(cot) ?? []]))
    : null;
  return NextResponse.json({ equipos });
}
