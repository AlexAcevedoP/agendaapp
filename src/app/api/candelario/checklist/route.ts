import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import {
  contarMarcasChecklist,
  crearItemChecklist,
  grupoDeSolicitud,
  leerChecklist,
  leerChecklistEliminados,
  moduloDeGrupo,
  ordenarChecklist,
  respuestaErrorChecklist,
} from "@/lib/checklist-db";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const grupo = grupoDeSolicitud(req);
    const gestion = new URL(req.url).searchParams.get("gestion") === "1";
    if (gestion) {
      const usuario = await autenticarPanel(req, moduloDeGrupo(grupo));
      if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
    }
    const pool = getDbPool();
    const items = await leerChecklist(pool, grupo);
    if (!gestion) return NextResponse.json({ items });
    const eliminados = await leerChecklistEliminados(pool, grupo);
    const marcas = await contarMarcasChecklist(pool, grupo, [...items, ...eliminados]);
    return NextResponse.json({ items, eliminados, marcas });
  } catch (err) {
    return respuestaErrorChecklist(err, "No se pudo cargar la lista");
  }
}

export async function POST(req: NextRequest) {
  try {
    const grupo = grupoDeSolicitud(req);
    const usuario = await autenticarPanel(req, moduloDeGrupo(grupo));
    if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
    const body = await req.json().catch(() => ({}));
    const item = await crearItemChecklist(
      getDbPool(),
      grupo,
      { nombre: body?.nombre, corto: body?.corto, reversible: body?.reversible },
      usuario
    );
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return respuestaErrorChecklist(err, "No se pudo agregar el ítem");
  }
}

export async function PUT(req: NextRequest) {
  try {
    const grupo = grupoDeSolicitud(req);
    const usuario = await autenticarPanel(req, moduloDeGrupo(grupo));
    if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
    const body = await req.json().catch(() => ({}));
    const items = await ordenarChecklist(getDbPool(), grupo, body?.orden, usuario);
    return NextResponse.json({ items });
  } catch (err) {
    return respuestaErrorChecklist(err, "No se pudo guardar el orden");
  }
}
