import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { contarUsoTags, crearTag, leerCatalogoTags, respuestaErrorTags } from "@/lib/tags-servicio-db";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const conUso = new URL(req.url).searchParams.get("uso") === "1";
  if (conUso) {
    const usuario = await autenticarPanel(req, "agendas-asesorias");
    if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  }
  try {
    const pool = getDbPool();
    const tags = await leerCatalogoTags(pool);
    if (!conUso) return NextResponse.json({ tags });
    return NextResponse.json({ tags, uso: await contarUsoTags(pool, tags) });
  } catch (err) {
    return respuestaErrorTags(err, "No se pudieron cargar los tags");
  }
}

export async function POST(req: NextRequest) {
  const usuario = await autenticarPanel(req, "agendas-asesorias");
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  try {
    const body = await req.json().catch(() => ({}));
    const tag = await crearTag(getDbPool(), { label: body?.label, color: body?.color }, usuario);
    return NextResponse.json({ tag }, { status: 201 });
  } catch (err) {
    return respuestaErrorTags(err, "No se pudo crear el tag");
  }
}
