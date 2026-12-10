import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { enTransaccion } from "@/lib/dotacion-db";
import { validarNiveles } from "@/lib/rangos";
import { asegurarTablaRangos, guardarNiveles, leerNiveles, prestadoresConServicios } from "@/lib/rangos-db";
import { autenticar, responderError } from "../respuestas";

export const runtime = "nodejs";

/**
 * Los niveles por servicios que se muestran en el header de Prestadores. Con
 * `?prestadores=1` trae también a todos los prestadores (con y sin dotación)
 * con sus servicios, para verlos por nivel.
 */
export async function GET(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const pool = getDbPool();
    const conPrestadores = new URL(request.url).searchParams.get("prestadores") === "1";
    const [guardados, prestadores] = await Promise.all([
      leerNiveles(pool),
      conPrestadores ? prestadoresConServicios(pool) : Promise.resolve(undefined),
    ]);
    return NextResponse.json({ ...guardados, prestadores });
  } catch (error) {
    return responderError(error, "/api/dotacion/rangos GET:", "No se pudieron cargar los rangos");
  }
}

/** Reemplaza todos los niveles. */
export async function PUT(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const body = await request.json().catch(() => null);
  const revisado = validarNiveles(body?.niveles);
  if ("error" in revisado) return NextResponse.json({ error: revisado.error }, { status: 400 });
  try {
    const pool = getDbPool();
    await asegurarTablaRangos(pool);
    await enTransaccion(pool, (conn) => guardarNiveles(conn, revisado.niveles, auth));
    return NextResponse.json(await leerNiveles(pool));
  } catch (error) {
    return responderError(error, "/api/dotacion/rangos PUT:", "No se pudieron guardar los rangos");
  }
}
