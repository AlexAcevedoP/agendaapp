import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { historialAvisos } from "@/lib/avisos-confirmacion/servidor";
import { AREAS_AVISO, esFiltroHistorial } from "@/lib/avisos-confirmacion/tipos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const auth = await autenticarPanel(request, AREAS_AVISO);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { searchParams } = new URL(request.url);
  const desde = searchParams.get("desde") || "";
  const hasta = searchParams.get("hasta") || "";
  const filtro = searchParams.get("filtro") || "todas";

  try {
    const respuesta = await historialAvisos(auth, {
      q: searchParams.get("q") || "",
      filtro: esFiltroHistorial(filtro) ? filtro : "todas",
      desde: DIA.test(desde) ? desde : null,
      hasta: DIA.test(hasta) ? hasta : null,
      pagina: Number(searchParams.get("pagina")) || 1,
    });
    return NextResponse.json(respuesta, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("/api/avisos-confirmacion/historial GET error:", error);
    return NextResponse.json({ error: "No se pudo cargar el historial de confirmaciones" }, { status: 500 });
  }
}
