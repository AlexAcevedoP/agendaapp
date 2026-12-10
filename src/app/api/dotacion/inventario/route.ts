import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { validarArticulo } from "@/lib/dotacion-inventario";
import { crearArticulo, listarArticulos } from "@/lib/dotacion-inventario-db";
import { autenticar, responderError } from "../respuestas";

export const runtime = "nodejs";

/** Los artículos de inventario (gorras, chaquetas…) con su existencia por variante. */
export async function GET(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json({ articulos: await listarArticulos(getDbPool()) });
  } catch (error) {
    return responderError(error, "/api/dotacion/inventario GET:", "No se pudo cargar el inventario");
  }
}

/** Crea un artículo nuevo, sin existencia: lo que hay se registra después como entrada. */
export async function POST(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const validado = validarArticulo(await request.json().catch(() => null));
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });
  try {
    const id = await crearArticulo(getDbPool(), validado.data, auth);
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return responderError(error, "/api/dotacion/inventario POST:", "No se pudo crear el artículo");
  }
}
