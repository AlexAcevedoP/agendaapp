import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { registrarClicAviso, tocarTimbreAvisos } from "@/lib/avisos-confirmacion/servidor";
import { AREAS_AVISO } from "@/lib/avisos-confirmacion/tipos";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request, AREAS_AVISO);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await params;
  const avisoId = Number(id);
  if (!Number.isInteger(avisoId) || avisoId <= 0) {
    return NextResponse.json({ error: "Aviso no válido" }, { status: 400 });
  }

  let cuerpo: { area?: unknown; origen?: unknown } = {};
  try {
    cuerpo = await request.json();
  } catch {
    return NextResponse.json({ error: "Solicitud no válida" }, { status: 400 });
  }

  try {
    const resultado = await registrarClicAviso(auth, avisoId, cuerpo.area, cuerpo.origen);
    if (!resultado.ok) return NextResponse.json({ error: resultado.error }, { status: resultado.status });
    await tocarTimbreAvisos();
    return NextResponse.json({ ok: true, apertura: resultado.apertura });
  } catch (error) {
    console.error("/api/avisos-confirmacion/[id]/abrir POST error:", error);
    return NextResponse.json({ error: "No se pudo registrar la apertura del aviso" }, { status: 500 });
  }
}
