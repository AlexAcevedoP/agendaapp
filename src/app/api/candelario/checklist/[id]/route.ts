import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import {
  actualizarItemChecklist,
  eliminarItemChecklist,
  grupoDeSolicitud,
  moduloDeGrupo,
  respuestaErrorChecklist,
  restaurarItemChecklist,
} from "@/lib/checklist-db";

export const runtime = "nodejs";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const grupo = grupoDeSolicitud(req);
    const usuario = await autenticarPanel(req, moduloDeGrupo(grupo));
    if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const item =
      body?.restaurar === true
        ? await restaurarItemChecklist(getDbPool(), grupo, id, usuario)
        : await actualizarItemChecklist(
            getDbPool(),
            grupo,
            id,
            { nombre: body?.nombre, corto: body?.corto, reversible: body?.reversible },
            usuario
          );
    return NextResponse.json({ item });
  } catch (err) {
    return respuestaErrorChecklist(err, "No se pudo guardar el ítem");
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const grupo = grupoDeSolicitud(req);
    const usuario = await autenticarPanel(req, moduloDeGrupo(grupo));
    if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });
    const { id } = await params;
    await eliminarItemChecklist(getDbPool(), grupo, id, usuario);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return respuestaErrorChecklist(err, "No se pudo eliminar el ítem");
  }
}
