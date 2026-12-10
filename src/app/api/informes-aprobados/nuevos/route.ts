import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { MODULO_INFORMES_APROBADOS } from "@/lib/informes-aprobados/tipos";
import { marcarInformesAprobadosVistos, nuevosInformesAprobados } from "@/lib/informes-aprobados/vistos";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await autenticarPanel(request, MODULO_INFORMES_APROBADOS);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    return NextResponse.json(await nuevosInformesAprobados(auth.email));
  } catch (error) {
    console.error("/api/informes-aprobados/nuevos GET error:", error);
    return NextResponse.json({ error: "No se pudieron contar los informes aprobados nuevos" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await autenticarPanel(request, MODULO_INFORMES_APROBADOS);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await marcarInformesAprobadosVistos(auth.email);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("/api/informes-aprobados/nuevos POST error:", error);
    return NextResponse.json({ error: "No se pudieron marcar como vistos los informes aprobados" }, { status: 500 });
  }
}
