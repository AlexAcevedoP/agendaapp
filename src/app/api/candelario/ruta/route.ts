import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { normalizarCot } from "@/lib/rutas";
import { MODULOS_CALENDARIO, seguimientoDeCotizacion } from "@/lib/seguimiento-cotizacion";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await autenticarPanel(request, MODULOS_CALENDARIO);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const cot = normalizarCot(new URL(request.url).searchParams.get("cotizacion"));
  if (!cot || !/^COT-[A-Z0-9_-]+$/.test(cot) || cot === "COT-UNKNOWN") {
    return NextResponse.json({ error: "Cotización inválida" }, { status: 400 });
  }

  const seguimiento = await seguimientoDeCotizacion(cot);
  if (seguimiento.rutas === null && seguimiento.equipos === null && seguimiento.movimientos === null) {
    return NextResponse.json({ error: "No se pudo consultar la ruta de esta cotización" }, { status: 500 });
  }
  return NextResponse.json(seguimiento);
}
