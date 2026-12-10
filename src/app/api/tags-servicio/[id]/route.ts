import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { actualizarTag, eliminarTag, respuestaErrorTags } from "@/lib/tags-servicio-db";

export const runtime = "nodejs";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await autenticarPanel(req, "agendas-asesorias");
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const tag = await actualizarTag(getDbPool(), id, { label: body?.label, color: body?.color }, usuario);
    return NextResponse.json({ tag });
  } catch (err) {
    return respuestaErrorTags(err, "No se pudo guardar el tag");
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await autenticarPanel(req, "agendas-asesorias");
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  try {
    const { id } = await params;
    return NextResponse.json(await eliminarTag(getDbPool(), id, usuario));
  } catch (err) {
    return respuestaErrorTags(err, "No se pudo eliminar el tag");
  }
}
