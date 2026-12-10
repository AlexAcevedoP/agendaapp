import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { desvincularContacto, enTransaccion, vincularContacto } from "@/lib/dotacion-db";
import { autenticar, idNumerico, responderError } from "../../respuestas";

export const runtime = "nodejs";

/** Confirma a qué contacto corresponde un prestador de la dotación. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "Ese registro no existe." }, { status: 404 });
  const body = await request.json().catch(() => null);
  const contactId = typeof body?.contactId === "string" ? body.contactId.trim() : "";
  if (!contactId) return NextResponse.json({ error: "Escoge el contacto." }, { status: 400 });
  try {
    await enTransaccion(getDbPool(), (conn) => vincularContacto(conn, id, contactId, auth));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/:id/contacto PUT:", "No se pudo enlazar el contacto");
  }
}

/** Le quita el contacto: el prestador vuelve a quedar por confirmar. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "Ese registro no existe." }, { status: 404 });
  try {
    await enTransaccion(getDbPool(), (conn) => desvincularContacto(conn, id, auth));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/:id/contacto DELETE:", "No se pudo quitar el contacto");
  }
}
