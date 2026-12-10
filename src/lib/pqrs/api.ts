import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel, type UsuarioPanel } from "@/lib/auth-panel";
import { ensurePqrsSchema } from "./esquema";
import { ErrorPqrs } from "./consultas";

export const MODULO_PQRS = "quejas-sugerencias";

export async function entrarPqrs(request: Request): Promise<UsuarioPanel | NextResponse> {
  const auth = await autenticarPanel(request, MODULO_PQRS);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensurePqrsSchema();
  } catch (error) {
    console.error("ensurePqrsSchema error:", error);
    return NextResponse.json(
      { error: "No se pudieron preparar las tablas de Quejas y sugerencias." },
      { status: 500 }
    );
  }
  return auth;
}

export function respuestaDeError(error: unknown, contexto: string): NextResponse {
  if (error instanceof ErrorPqrs) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(`${contexto} error:`, error);
  return NextResponse.json({ error: "Ocurrió un error inesperado. Intenta nuevamente." }, { status: 500 });
}

export async function leerJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function idDeRuta(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}
