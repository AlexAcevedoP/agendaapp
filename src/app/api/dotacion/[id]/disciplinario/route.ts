import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { quitarMarcaDisciplinaria } from "@/lib/dotacion-disciplinario-db";
import { enTransaccion } from "@/lib/dotacion-db";
import { autenticar, idNumerico, responderError } from "../../respuestas";

export const runtime = "nodejs";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "Ese registro no existe." }, { status: 404 });
  try {
    await enTransaccion(getDbPool(), (conn) => quitarMarcaDisciplinaria(conn, id, auth));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/:id/disciplinario DELETE:", "No se pudo quitar la marca disciplinaria");
  }
}
