import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { fechaISO, normalizarCot } from "@/lib/rutas";
import { detalleDeInformeAprobado, paginaDeInformesAprobados } from "@/lib/informes-aprobados/consultas";
import { MODULO_INFORMES_APROBADOS, TAMANOS_PAGINA } from "@/lib/informes-aprobados/tipos";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await autenticarPanel(request, MODULO_INFORMES_APROBADOS);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const sp = new URL(request.url).searchParams;

  try {
    if (sp.has("cotizacion")) {
      const cot = normalizarCot(sp.get("cotizacion"));
      if (!cot || !/^COT-[A-Z0-9_-]+$/.test(cot)) {
        return NextResponse.json({ error: "Cotización inválida" }, { status: 400 });
      }
      const detalle = await detalleDeInformeAprobado(cot);
      if (!detalle) {
        return NextResponse.json({ error: `Los informes de ${cot} no están aprobados` }, { status: 404 });
      }
      return NextResponse.json(detalle);
    }

    const tamano = Number(sp.get("tamano"));
    const pagina = await paginaDeInformesAprobados(
      {
        q: (sp.get("q") ?? "").slice(0, 100),
        desde: fechaISO(sp.get("desde")) ?? "",
        hasta: fechaISO(sp.get("hasta")) ?? "",
        aprobadoPor: (sp.get("aprobadoPor") ?? "").trim().toLowerCase(),
        tipo: (sp.get("tipo") ?? "").trim().toLowerCase(),
        envio: (sp.get("envio") ?? "").trim().toLowerCase(),
      },
      Number(sp.get("pagina")) || 1,
      (TAMANOS_PAGINA as readonly number[]).includes(tamano) ? tamano : TAMANOS_PAGINA[0]
    );
    return NextResponse.json(pagina);
  } catch (error) {
    console.error("/api/informes-aprobados GET error:", error);
    return NextResponse.json({ error: "No se pudieron cargar los informes aprobados" }, { status: 500 });
  }
}
