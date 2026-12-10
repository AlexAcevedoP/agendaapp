import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { anularDescuento, enTransaccion } from "@/lib/dotacion-db";
import { autenticar, idNumerico, responderError } from "../../../respuestas";

export const runtime = "nodejs";

/** Anula un descuento. No se borra: queda guardado con quién lo anuló. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; descuentoId: string }> }
) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const { id: idTexto, descuentoId: descuentoTexto } = await params;
  const id = idNumerico(idTexto);
  const descuentoId = idNumerico(descuentoTexto);
  if (!id || !descuentoId) return NextResponse.json({ error: "Ese descuento no existe." }, { status: 404 });
  try {
    await enTransaccion(getDbPool(), (conn) => anularDescuento(conn, id, descuentoId, auth));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/:id/descuentos/:descuentoId DELETE:", "No se pudo anular el descuento");
  }
}
