import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { vistasDeCotizaciones } from "@/lib/avisos-confirmacion/servidor";
import { AREAS_AVISO, MAX_COTIZACIONES_VISTAS } from "@/lib/avisos-confirmacion/tipos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await autenticarPanel(request, AREAS_AVISO);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const crudo = new URL(request.url).searchParams.get("c") || "";
  const cotizaciones = crudo
    .split(",")
    .map((c) => c.trim())
    .filter((c) => /^[A-Za-z0-9-]{1,64}$/.test(c))
    .slice(0, MAX_COTIZACIONES_VISTAS);

  try {
    const vistas = await vistasDeCotizaciones(auth, cotizaciones);
    return NextResponse.json({ vistas }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("/api/avisos-confirmacion/vistas GET error:", error);
    return NextResponse.json({ error: "No se pudieron cargar las vistas por área" }, { status: 500 });
  }
}
