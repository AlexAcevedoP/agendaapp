import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { actualizarTagLogistica, eliminarTagLogistica, respuestaErrorTagsLogistica } from "@/lib/logistica-tags-db";

export const runtime = "nodejs";

const MODULO = "agenda-logistica";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await autenticarPanel(req, MODULO);
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const tag = await actualizarTagLogistica(
      getDbPool(),
      id,
      { nombre: body?.nombre, color: body?.color, texto: body?.texto, enColumna: body?.enColumna, enFila: body?.enFila },
      usuario
    );
    return NextResponse.json({ tag });
  } catch (err) {
    return respuestaErrorTagsLogistica(err, "No se pudo guardar el tag");
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await autenticarPanel(req, MODULO);
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
  try {
    const { id } = await params;
    return NextResponse.json(await eliminarTagLogistica(getDbPool(), id, usuario));
  } catch (err) {
    return respuestaErrorTagsLogistica(err, "No se pudo eliminar el tag");
  }
}
