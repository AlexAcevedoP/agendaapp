import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { ErrorPlantilla, guardarPlantillaWhatsApp, leerPlantillaWhatsApp } from "@/lib/plantilla-whatsapp-db";
import { PLANTILLA_ACTAS } from "@/lib/plantilla-whatsapp-actas";

export const runtime = "nodejs";

const MODULO = "relatorias-actas";

function respuestaError(err: unknown, porDefecto: string) {
  if (err instanceof ErrorPlantilla) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error(`plantilla whatsapp actas: ${porDefecto}:`, err);
  return NextResponse.json({ error: porDefecto }, { status: 500 });
}

export async function GET() {
  try {
    return NextResponse.json(await leerPlantillaWhatsApp(getDbPool(), PLANTILLA_ACTAS));
  } catch (err) {
    return respuestaError(err, "No se pudo cargar la plantilla");
  }
}

export async function PUT(req: NextRequest) {
  const usuario = await autenticarPanel(req, MODULO);
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  try {
    const body = await req.json().catch(() => ({}));
    const plantilla = await guardarPlantillaWhatsApp(
      getDbPool(),
      { texto: body?.texto, predeterminada: body?.predeterminada },
      usuario.email,
      PLANTILLA_ACTAS
    );
    return NextResponse.json(plantilla);
  } catch (err) {
    return respuestaError(err, "No se pudo guardar la plantilla");
  }
}
