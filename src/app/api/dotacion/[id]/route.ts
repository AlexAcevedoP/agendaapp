import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { validarCamposDotacion } from "@/lib/dotacion";
import { actualizarDotacion, enTransaccion } from "@/lib/dotacion-db";
import { autenticar, idNumerico, responderError } from "../respuestas";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "Ese registro no existe." }, { status: 404 });
  const validado = validarCamposDotacion(await request.json().catch(() => null));
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });
  try {
    await enTransaccion(getDbPool(), (conn) => actualizarDotacion(conn, id, validado.data, auth));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/:id PATCH:", "No se pudieron guardar los cambios");
  }
}
