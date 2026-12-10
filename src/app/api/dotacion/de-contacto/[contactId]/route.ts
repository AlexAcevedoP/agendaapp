import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { dotacionDeContacto } from "@/lib/dotacion-db";
import { autenticar, responderError } from "../../respuestas";

export const runtime = "nodejs";

/** La dotación de un contacto, con todos sus descuentos, para su ficha en el directorio. `null` si no tiene. */
export async function GET(request: Request, { params }: { params: Promise<{ contactId: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const contactId = decodeURIComponent((await params).contactId).trim();
  if (!contactId) return NextResponse.json({ error: "Falta el contacto." }, { status: 400 });
  try {
    return NextResponse.json({ dotacion: await dotacionDeContacto(getDbPool(), contactId) });
  } catch (error) {
    return responderError(error, "/api/dotacion/de-contacto/:contactId GET:", "No se pudo cargar la dotación del contacto");
  }
}
