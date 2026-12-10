import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { validarDescuento } from "@/lib/dotacion";
import { agregarDescuento, enTransaccion } from "@/lib/dotacion-db";
import { autenticar, idNumerico, responderError } from "../../respuestas";

export const runtime = "nodejs";

/** Registra un descuento que se le hizo al prestador por su dotación. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "Ese registro no existe." }, { status: 404 });
  const validado = validarDescuento(await request.json().catch(() => null));
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });
  try {
    await enTransaccion(getDbPool(), (conn) => agregarDescuento(conn, id, validado.data, auth));
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return responderError(error, "/api/dotacion/:id/descuentos POST:", "No se pudo guardar el descuento");
  }
}
