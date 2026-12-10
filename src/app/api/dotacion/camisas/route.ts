import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { validarRevisionCamisas } from "@/lib/dotacion";
import { crearRevisionCamisas, listarRevisionesCamisas } from "@/lib/dotacion-db";
import { autenticar, responderError } from "../respuestas";

export const runtime = "nodejs";

/** Las revisiones del inventario de camisas, de la más reciente a la más antigua. */
export async function GET(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json({ revisiones: await listarRevisionesCamisas(getDbPool()) });
  } catch (error) {
    return responderError(error, "/api/dotacion/camisas GET:", "No se pudo cargar el inventario de camisas");
  }
}

/** Guarda un conteo de camisas (o un pedido), por talla. */
export async function POST(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const validado = validarRevisionCamisas(await request.json().catch(() => null));
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });
  try {
    const id = await crearRevisionCamisas(getDbPool(), validado.data, auth);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return responderError(error, "/api/dotacion/camisas POST:", "No se pudo guardar la revisión");
  }
}
