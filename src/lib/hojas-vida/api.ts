import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel, type UsuarioPanel } from "@/lib/auth-panel";
import { MODULO_PQRS } from "../pqrs/api";
import { ensureHojasVidaSchema } from "./esquema";

export async function entrarHojasVida(request: Request): Promise<UsuarioPanel | NextResponse> {
  const auth = await autenticarPanel(request, MODULO_PQRS);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await ensureHojasVidaSchema();
  } catch (error) {
    console.error("ensureHojasVidaSchema error:", error);
    return NextResponse.json({ error: "No se pudieron preparar las tablas de Hojas de vida." }, { status: 500 });
  }
  return auth;
}
