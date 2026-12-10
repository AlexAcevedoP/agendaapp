import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { avisosPendientes } from "@/lib/avisos-confirmacion/servidor";
import { AREAS_AVISO } from "@/lib/avisos-confirmacion/tipos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await autenticarPanel(request, AREAS_AVISO);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const crudo = new URL(request.url).searchParams.get("cambiosDesde");
  const desde = crudo ? new Date(crudo) : null;
  const cambiosDesde = desde && !Number.isNaN(desde.getTime()) ? desde : null;

  try {
    return NextResponse.json(await avisosPendientes(auth, cambiosDesde), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("/api/avisos-confirmacion GET error:", error);
    return NextResponse.json({ error: "No se pudieron cargar los avisos de confirmación" }, { status: 500 });
  }
}
