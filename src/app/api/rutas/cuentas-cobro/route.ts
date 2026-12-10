import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { contarCuentasConductores, listarCuentasConductores, type EstadoRevisionCuentas } from "@/lib/rutas-cobros";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const pedido = new URL(request.url).searchParams.get("estado");
  const estado: EstadoRevisionCuentas = pedido === "aprobadas" || pedido === "devueltas" ? pedido : "por_aprobar";

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const [cuentas, conteos] = await Promise.all([
        listarCuentasConductores(connection, estado),
        contarCuentasConductores(connection),
      ]);
      return NextResponse.json({ cuentas, conteos });
    } finally {
      connection.release();
    }
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/cuentas-cobro GET error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
