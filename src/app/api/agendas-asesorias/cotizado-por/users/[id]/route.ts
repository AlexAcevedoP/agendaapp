import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";

export const runtime = 'nodejs';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const usuario = await autenticarPanel(req, "agendas-asesorias");
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  if (!id || typeof body?.activo !== "boolean") {
    return NextResponse.json({ error: "Indica si la persona queda activa o inactiva" }, { status: 400 });
  }

  try {
    const [result] = await getDbPool().query(
      `UPDATE app_fd_sig_cot SET c_active = ?, dateModified = NOW(), modifiedBy = ?, modifiedByName = ? WHERE id = ?`,
      [body.activo ? 'true' : 'false', usuario.email, usuario.nombre || usuario.email, id]
    );
    if ((result as any).affectedRows === 0) {
      return NextResponse.json({ error: "Esa persona ya no está en la lista" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("/api/agendas-asesorias/cotizado-por/users/[id] PATCH error:", err);
    return NextResponse.json({ error: "No se pudo guardar el cambio" }, { status: 500 });
  }
}
