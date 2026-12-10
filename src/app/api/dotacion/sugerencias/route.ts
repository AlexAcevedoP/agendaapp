import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { sugerirContactosPendientes } from "@/lib/dotacion-db";
import { autenticar, responderError } from "../respuestas";

export const runtime = "nodejs";

/** Para cada prestador que está por confirmar, los contactos que podrían ser esa persona. */
export async function GET(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json({ sugerencias: await sugerirContactosPendientes(getDbPool()) });
  } catch (error) {
    return responderError(error, "/api/dotacion/sugerencias GET:", "No se pudieron buscar los contactos parecidos");
  }
}
