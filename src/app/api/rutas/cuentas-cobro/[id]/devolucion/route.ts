import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { texto } from "@/lib/rutas";
import { MAX_MOTIVO_DEVOLUCION, MAX_RUTAS_PEDIR_SUGERIDO, devolverCuentaConductor } from "@/lib/rutas-cobros";
import { MENSAJE_CHOQUE, esChoqueDeConcurrencia, statusDeError } from "@/lib/rutas-fases";

export const runtime = "nodejs";

function idValido(raw: string): string | null {
  const id = decodeURIComponent(raw).trim();
  return /^CC-\d{1,12}$/i.test(id) ? id.toUpperCase() : null;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const id = idValido((await params).id);
  if (!id) return NextResponse.json({ error: "Cuenta de cobro inválida" }, { status: 400 });

  const body = await request.json().catch(() => ({}));
  const motivo = texto(body?.motivo, MAX_MOTIVO_DEVOLUCION);
  const crudas: unknown[] = Array.isArray(body?.pedir_sugerido) ? body.pedir_sugerido : [];
  const pedirSugerido = crudas.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (pedirSugerido.length !== crudas.length || pedirSugerido.length > MAX_RUTAS_PEDIR_SUGERIDO) {
    return NextResponse.json({ error: "Las rutas en las que pides el sugerido no son válidas" }, { status: 400 });
  }
  if (!motivo && pedirSugerido.length === 0) {
    return NextResponse.json({ error: "Cuéntale al conductor qué tiene que corregir" }, { status: 400 });
  }

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const resultado = await devolverCuentaConductor(
        connection,
        id,
        motivo,
        { email: auth.email, nombre: auth.nombre },
        pedirSugerido
      );
      return NextResponse.json({ success: true, motivo: resultado.motivo });
    } finally {
      connection.release();
    }
  } catch (error) {
    const status = statusDeError(error);
    if (status) return NextResponse.json({ error: (error as Error).message }, { status });
    if (esChoqueDeConcurrencia(error)) return NextResponse.json({ error: MENSAJE_CHOQUE }, { status: 409 });
    const err = error as Error;
    console.error("/api/rutas/cuentas-cobro/[id]/devolucion error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
