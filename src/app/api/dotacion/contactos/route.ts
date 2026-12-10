import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { asegurarTablasDotacion, buscarContactos } from "@/lib/dotacion-db";
import { autenticar, responderError } from "../respuestas";

export const runtime = "nodejs";

/** Busca contactos por nombre o documento, para enlazarlos a mano con un prestador de la dotación. */
export async function GET(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const consulta = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const pool = getDbPool();
    await asegurarTablasDotacion(pool);
    return NextResponse.json({ contactos: await buscarContactos(pool, consulta) });
  } catch (error) {
    return responderError(error, "/api/dotacion/contactos GET:", "No se pudieron buscar los contactos");
  }
}
