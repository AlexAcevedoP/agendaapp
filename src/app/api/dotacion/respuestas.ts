import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel, type UsuarioPanel } from "@/lib/auth-panel";
import { ErrorDotacion } from "@/lib/dotacion-db";
import { esChoqueDeConcurrencia } from "@/lib/rutas-fases";

/** La dotación vive dentro de «Contactos Prestadores»: la ve y la cambia quien tenga ese módulo. */
const MODULO = "contactos-prestadores";

/** Quien trabaja las cuentas de cobro también ve lo de dotación que aparece en cada cuenta. */
export const MODULOS_CON_CUENTAS = [
  MODULO,
  "cuentas-cobro",
  "cuentas-cobro-aprobacion",
  "cuentas-cobro-pagos",
] as const;

export async function autenticar(
  request: Request,
  modulos: string | readonly string[] = MODULO
): Promise<UsuarioPanel | NextResponse> {
  const auth = await autenticarPanel(request, modulos);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  return auth;
}

export function responderError(error: unknown, donde: string, porDefecto: string): NextResponse {
  if (error instanceof ErrorDotacion) return NextResponse.json({ error: error.message }, { status: error.status });
  if (esChoqueDeConcurrencia(error)) {
    return NextResponse.json(
      { error: "Otra persona estaba guardando un cambio al mismo tiempo. Intenta de nuevo." },
      { status: 409 }
    );
  }
  console.error(donde, error);
  return NextResponse.json({ error: porDefecto }, { status: 500 });
}

export function idNumerico(texto: string): number | null {
  const n = Number(texto);
  return Number.isInteger(n) && n > 0 ? n : null;
}
