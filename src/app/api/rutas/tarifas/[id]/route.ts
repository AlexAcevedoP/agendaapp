import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { statusDeError } from "@/lib/rutas-fases";
import { anularTarifa } from "@/lib/rutas-tarifas-db";

export const runtime = "nodejs";

/** Elimina un valor hora: queda en el historial como eliminado y deja de aplicar. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Valor hora inválido" }, { status: 400 });

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      await anularTarifa(connection, id, { email: auth.email, nombre: auth.nombre });
      return NextResponse.json({ success: true });
    } finally {
      connection.release();
    }
  } catch (error) {
    const status = statusDeError(error);
    if (status) return NextResponse.json({ error: (error as Error).message }, { status });
    console.error("/api/rutas/tarifas/[id] DELETE error:", error);
    return NextResponse.json({ error: "No se pudo eliminar el valor hora" }, { status: 500 });
  }
}
