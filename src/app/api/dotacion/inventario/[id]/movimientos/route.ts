import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { validarMovimiento } from "@/lib/dotacion-inventario";
import { listarMovimientos, registrarMovimiento, variantesDeArticulo } from "@/lib/dotacion-inventario-db";
import { autenticar, idNumerico, responderError } from "../../../respuestas";

export const runtime = "nodejs";

/** Entradas, salidas y ajustes del artículo, del más reciente al más antiguo (incluye los anulados). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "Ese artículo no existe." }, { status: 404 });
  try {
    return NextResponse.json({ movimientos: await listarMovimientos(getDbPool(), id) });
  } catch (error) {
    return responderError(error, "/api/dotacion/inventario/:id/movimientos GET:", "No se pudieron cargar los movimientos");
  }
}

/** Registra una entrada, una salida o un ajuste por conteo. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "Ese artículo no existe." }, { status: 404 });
  try {
    const pool = getDbPool();
    const variantes = await variantesDeArticulo(pool, id);
    if (!variantes) return NextResponse.json({ error: "Ese artículo ya no está. Actualiza la página." }, { status: 404 });
    const validado = validarMovimiento(await request.json().catch(() => null), variantes);
    if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });
    const filas = await registrarMovimiento(pool, id, validado.data, auth);
    return NextResponse.json({ filas }, { status: 201 });
  } catch (error) {
    return responderError(error, "/api/dotacion/inventario/:id/movimientos POST:", "No se pudo registrar el movimiento");
  }
}
