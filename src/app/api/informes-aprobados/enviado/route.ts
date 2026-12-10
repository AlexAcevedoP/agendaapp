import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { normalizarCot } from "@/lib/rutas";
import { estaAprobado } from "@/lib/informes-aprobados/consultas";
import { marcarInformeEnviado, quitarInformeEnviado } from "@/lib/informes-aprobados/enviados";
import { MODULO_INFORMES_APROBADOS } from "@/lib/informes-aprobados/tipos";

export const runtime = "nodejs";

export async function PUT(request: Request) {
  const auth = await autenticarPanel(request, MODULO_INFORMES_APROBADOS);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = (await request.json().catch(() => null)) as { cotizacion?: unknown; enviado?: unknown } | null;
  const cot = normalizarCot(body?.cotizacion);
  if (!cot || !/^COT-[A-Z0-9_-]+$/.test(cot)) {
    return NextResponse.json({ error: "Cotización inválida" }, { status: 400 });
  }
  if (typeof body?.enviado !== "boolean") {
    return NextResponse.json({ error: "Falta indicar si el informe se envió" }, { status: 400 });
  }

  try {
    if (!(await estaAprobado(cot))) {
      return NextResponse.json({ error: `Los informes de ${cot} no están aprobados` }, { status: 404 });
    }
    if (!body.enviado) {
      await quitarInformeEnviado(cot);
      return NextResponse.json({ cotizacion: cot, enviadoPor: null, enviadoEn: null });
    }
    const envio = await marcarInformeEnviado(cot, { email: auth.email, nombre: auth.nombre });
    return NextResponse.json({ cotizacion: cot, ...envio });
  } catch (error) {
    console.error("/api/informes-aprobados/enviado PUT error:", error);
    return NextResponse.json({ error: "No se pudo guardar la marca de enviado" }, { status: 500 });
  }
}
