import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { cambiarValorLinea } from "@/lib/rutas-cobros";
import { MENSAJE_CHOQUE, esChoqueDeConcurrencia, statusDeError } from "@/lib/rutas-fases";
import { validarCambioValor } from "@/lib/rutas-tarifas";

export const runtime = "nodejs";

function idValido(raw: string): string | null {
  const id = decodeURIComponent(raw).trim();
  return /^CC-\d{1,12}$/i.test(id) ? id.toUpperCase() : null;
}

/**
 * Logística le cambia el valor a una ruta de la cuenta sin devolverla.
 * `{ valor, valor_actual?, explicacion? }`: con `valor_actual` (lo que vio),
 * si el conductor la cambió mientras tanto responde 409 y no toca nada.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; rutaId: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const crudos = await params;
  const id = idValido(crudos.id);
  const rutaId = Number(crudos.rutaId);
  if (!id) return NextResponse.json({ error: "Cuenta de cobro inválida" }, { status: 400 });
  if (!Number.isInteger(rutaId) || rutaId <= 0) return NextResponse.json({ error: "Ruta inválida" }, { status: 400 });

  const validado = validarCambioValor(await request.json().catch(() => null));
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const resultado = await cambiarValorLinea(connection, id, rutaId, validado.data, {
        email: auth.email,
        nombre: auth.nombre,
      });
      return NextResponse.json({ success: true, ...resultado });
    } finally {
      connection.release();
    }
  } catch (error) {
    const status = statusDeError(error);
    if (status) return NextResponse.json({ error: (error as Error).message }, { status });
    if (esChoqueDeConcurrencia(error)) return NextResponse.json({ error: MENSAJE_CHOQUE }, { status: 409 });
    console.error("/api/rutas/cuentas-cobro/[id]/lineas/[rutaId] PATCH error:", error);
    return NextResponse.json({ error: "No se pudo cambiar el valor" }, { status: 500 });
  }
}
