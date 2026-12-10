import { NextResponse } from "next/server";
import { getAdminDb } from "@/../lib/firebase-admin";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { CAMPO_COEFICIENTE, resumirCoeficientes } from "@/lib/coeficientes-cotizacion";
import { normalizarCot } from "@/lib/rutas";
import { MODULOS_CALENDARIO } from "@/lib/seguimiento-cotizacion";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await autenticarPanel(request, MODULOS_CALENDARIO);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const cot = normalizarCot(new URL(request.url).searchParams.get("cotizacion"));
  if (!cot || !/^COT-[A-Z0-9_-]+$/.test(cot) || cot === "COT-UNKNOWN") {
    return NextResponse.json({ error: "Cotización inválida" }, { status: 400 });
  }

  try {
    const snap = await getAdminDb()
      .collection(cot)
      .doc("Users")
      .collection("Participants")
      .select(CAMPO_COEFICIENTE)
      .get();
    const valores = snap.docs.map((doc) => doc.get(CAMPO_COEFICIENTE));
    return NextResponse.json(resumirCoeficientes(cot, valores));
  } catch (error) {
    console.error(`coeficientes ${cot}:`, error);
    return NextResponse.json({ error: "No se pudieron sumar los coeficientes de esta cotización" }, { status: 500 });
  }
}
