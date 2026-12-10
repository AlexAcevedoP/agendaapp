import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { esClaveDiligencia } from "@/lib/rutas";
import { equiposPorCotizacion, type EquipoDeParada } from "@/lib/rutas-equipos";
import { fichosPorCotizacion } from "@/lib/fichos-admin";
import type { FichosCotizacion } from "@/app/dashboard/modules/agendaLogistica/inventario/types/fichos";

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
    const [rutaRows]: any = await pool.query(`SELECT id FROM rutas WHERE id = ?`, [id]);
    if (!rutaRows || rutaRows.length === 0) {
      return NextResponse.json({ error: "Ruta no encontrada" }, { status: 404 });
    }
    const [paradaRows]: any = await pool.query(
      `SELECT cot_id FROM rutas_paradas WHERE ruta_id = ?`,
      [id]
    );
    const cots: string[] = (paradaRows as any[])
      .map((r) => String(r.cot_id))
      .filter((cot) => !esClaveDiligencia(cot));

    const [mapaEquipos, mapaFichos] = await Promise.all([
      equiposPorCotizacion(cots),
      fichosPorCotizacion(cots).catch((error) => {
        console.error("/api/rutas/[id]/equipos fichos error:", error);
        return null;
      }),
    ]);

    const equipos: Record<string, EquipoDeParada[]> | null = mapaEquipos
      ? Object.fromEntries(cots.map((cot) => [cot, mapaEquipos.get(cot) ?? []]))
      : null;
    const fichos: Record<string, FichosCotizacion> | null = mapaFichos
      ? Object.fromEntries(mapaFichos)
      : null;

    return NextResponse.json({ equipos, fichos });
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/[id]/equipos GET error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
