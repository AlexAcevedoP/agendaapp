import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { avisosCuentasConductores } from "@/lib/rutas-cobros";

export const runtime = "nodejs";

/** Campana de Agenda Logística: cuentas de conductores que todavía no aprueba logística. */
export async function GET(request: Request) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const connection = await getDbPool().getConnection();
    try {
      return NextResponse.json({ cuentas: await avisosCuentasConductores(connection) });
    } finally {
      connection.release();
    }
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/cuentas-cobro/avisos GET error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
