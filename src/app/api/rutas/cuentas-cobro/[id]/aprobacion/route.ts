import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { aprobarCuentaConductor, quitarAprobacionCuentaConductor } from "@/lib/rutas-cobros";
import { MENSAJE_CHOQUE, esChoqueDeConcurrencia, statusDeError } from "@/lib/rutas-fases";

export const runtime = "nodejs";

function idValido(raw: string): string | null {
  const id = decodeURIComponent(raw).trim();
  return /^CC-\d{1,12}$/i.test(id) ? id.toUpperCase() : null;
}

async function manejar(request: Request, params: Promise<{ id: string }>, aprobar: boolean) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const id = idValido((await params).id);
  if (!id) return NextResponse.json({ error: "Cuenta de cobro inválida" }, { status: 400 });

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const quien = { email: auth.email, nombre: auth.nombre };
      if (aprobar) await aprobarCuentaConductor(connection, id, quien);
      else await quitarAprobacionCuentaConductor(connection, id, quien);
      return NextResponse.json({ success: true });
    } finally {
      connection.release();
    }
  } catch (error) {
    const status = statusDeError(error);
    if (status) return NextResponse.json({ error: (error as Error).message }, { status });
    if (esChoqueDeConcurrencia(error)) return NextResponse.json({ error: MENSAJE_CHOQUE }, { status: 409 });
    const err = error as Error;
    console.error("/api/rutas/cuentas-cobro/[id]/aprobacion error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return manejar(request, params, true);
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return manejar(request, params, false);
}
