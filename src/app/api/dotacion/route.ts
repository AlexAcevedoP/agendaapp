import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { crearDotacion, enTransaccion, listarDotacion } from "@/lib/dotacion-db";
import { autenticar, responderError } from "./respuestas";

export const runtime = "nodejs";

/** Los prestadores presenciales con su dotación, su contacto y sus descuentos. */
export async function GET(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const prestadores = await listarDotacion(getDbPool());
    return NextResponse.json({ prestadores });
  } catch (error) {
    return responderError(error, "/api/dotacion GET:", "No se pudo cargar la dotación");
  }
}

/** Le abre dotación a un contacto que todavía no tiene. */
export async function POST(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const body = await request.json().catch(() => null);
  const contactId = typeof body?.contactId === "string" ? body.contactId.trim() : "";
  if (!contactId) return NextResponse.json({ error: "Escoge el contacto." }, { status: 400 });
  try {
    const id = await enTransaccion(getDbPool(), (conn) => crearDotacion(conn, contactId, auth));
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return responderError(error, "/api/dotacion POST:", "No se pudo crear la dotación");
  }
}
