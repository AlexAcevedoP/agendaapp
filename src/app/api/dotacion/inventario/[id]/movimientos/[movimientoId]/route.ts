import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { anularMovimiento } from "@/lib/dotacion-inventario-db";
import { autenticar, idNumerico, responderError } from "../../../../respuestas";

export const runtime = "nodejs";

/** Anula un movimiento que quedó mal. No se borra: queda tachado en el historial. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; movimientoId: string }> }
) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const p = await params;
  const id = idNumerico(p.id);
  const movimientoId = idNumerico(p.movimientoId);
  if (!id || !movimientoId) return NextResponse.json({ error: "Ese movimiento no existe." }, { status: 404 });
  try {
    await anularMovimiento(getDbPool(), id, movimientoId, auth);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/inventario/:id/movimientos/:movimientoId DELETE:", "No se pudo anular el movimiento");
  }
}
