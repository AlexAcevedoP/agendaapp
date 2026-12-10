import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { dotacionDeCuenta } from "@/lib/dotacion-cuentas";
import { MODULOS_CON_CUENTAS, autenticar, responderError } from "../../respuestas";

export const runtime = "nodejs";

/**
 * Lo que una cuenta de cobro tiene que ver con la dotación de su prestador:
 * cuánto debe y cuánto le abonó esta cuenta. `dotacion` es `null` si el
 * prestador no tiene dotación o todavía no está enlazado con su contacto.
 */
export async function GET(request: Request, { params }: { params: Promise<{ cuentaId: string }> }) {
  const auth = await autenticar(request, MODULOS_CON_CUENTAS);
  if (auth instanceof NextResponse) return auth;
  const cuentaId = decodeURIComponent((await params).cuentaId).trim();
  if (!cuentaId) return NextResponse.json({ error: "Falta la cuenta de cobro." }, { status: 400 });
  try {
    return NextResponse.json({ dotacion: await dotacionDeCuenta(getDbPool(), cuentaId) });
  } catch (error) {
    return responderError(error, "/api/dotacion/de-cuenta/:cuentaId GET:", "No se pudo consultar la dotación del prestador");
  }
}
