import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { cargarBitacora, cargarEvidencias } from "@/lib/rutas-fases";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const [existe] = await connection.query(`SELECT id FROM rutas WHERE id = ?`, [id]);
      if ((existe as any[]).length === 0) {
        return NextResponse.json({ error: "Ruta no encontrada" }, { status: 404 });
      }

      const [evidencias, bitacora] = await Promise.all([
        cargarEvidencias(connection, id),
        cargarBitacora(connection, id),
      ]);

      const porCot: Record<string, typeof evidencias> = {};
      for (const e of evidencias) (porCot[e.cot_id] ??= []).push(e);

      return NextResponse.json({ evidencias: porCot, bitacora });
    } finally {
      connection.release();
    }
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/[id]/seguimiento GET error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
