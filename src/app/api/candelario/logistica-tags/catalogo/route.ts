import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import {
  contarUsoTagsLogistica,
  crearTagLogistica,
  leerCatalogoLogistica,
  ordenarTagsLogistica,
  respuestaErrorTagsLogistica,
} from "@/lib/logistica-tags-db";

export const runtime = "nodejs";

const MODULO = "agenda-logistica";

export async function GET(req: NextRequest) {
  const conUso = new URL(req.url).searchParams.get("uso") === "1";
  if (conUso) {
    const usuario = await autenticarPanel(req, MODULO);
    if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  }
  try {
    const pool = getDbPool();
    const tags = await leerCatalogoLogistica(pool);
    if (!conUso) return NextResponse.json({ tags });
    return NextResponse.json({ tags, uso: await contarUsoTagsLogistica(pool, tags) });
  } catch (err) {
    return respuestaErrorTagsLogistica(err, "No se pudieron cargar los tags de logística");
  }
}

export async function POST(req: NextRequest) {
  const usuario = await autenticarPanel(req, MODULO);
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  try {
    const body = await req.json().catch(() => ({}));
    const tag = await crearTagLogistica(
      getDbPool(),
      { nombre: body?.nombre, color: body?.color, texto: body?.texto, enColumna: body?.enColumna, enFila: body?.enFila },
      usuario
    );
    return NextResponse.json({ tag }, { status: 201 });
  } catch (err) {
    return respuestaErrorTagsLogistica(err, "No se pudo crear el tag");
  }
}

export async function PUT(req: NextRequest) {
  const usuario = await autenticarPanel(req, MODULO);
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  try {
    const body = await req.json().catch(() => ({}));
    const tags = await ordenarTagsLogistica(getDbPool(), body?.orden, usuario);
    return NextResponse.json({ tags });
  } catch (err) {
    return respuestaErrorTagsLogistica(err, "No se pudo guardar el orden");
  }
}
