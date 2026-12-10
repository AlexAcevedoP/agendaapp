import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { cargarRuta } from "@/lib/rutas";
import { MENSAJE_CHOQUE, esChoqueDeConcurrencia, statusDeError } from "@/lib/rutas-fases";
import { corregirHorasRuta, validarCorreccionHoras } from "@/lib/rutas-horas";

export const runtime = "nodejs";

/**
 * Logística corrige la hora de inicio o la de llegada a la oficina, con un
 * motivo. Responde la ruta como quedó y, si está en una cuenta de cobro del
 * conductor todavía sin aprobar, cuál: el sugerido de esa ruta cambió.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const body = await request.json().catch(() => null);
  const validado = validarCorreccionHoras(body);
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const resultado = await corregirHorasRuta(connection, id, validado.data, {
        id: `logistica:${auth.email}`,
        nombre: auth.nombre ?? auth.email,
      });
      const ruta = await cargarRuta(connection, id);
      return NextResponse.json({ success: true, ruta, ...resultado });
    } finally {
      connection.release();
    }
  } catch (error) {
    const status = statusDeError(error);
    if (status) return NextResponse.json({ error: (error as Error).message }, { status });
    if (esChoqueDeConcurrencia(error)) return NextResponse.json({ error: MENSAJE_CHOQUE }, { status: 409 });
    console.error("/api/rutas/[id]/horas PATCH error:", error);
    return NextResponse.json({ error: "No se pudieron corregir las horas" }, { status: 500 });
  }
}
