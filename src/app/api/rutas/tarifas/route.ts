import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { diaColombia } from "@/lib/hora-colombia";
import { MENSAJE_CHOQUE, esChoqueDeConcurrencia, statusDeError } from "@/lib/rutas-fases";
import { validarTarifa } from "@/lib/rutas-tarifas";
import { fijarTarifa, listarTarifas } from "@/lib/rutas-tarifas-db";

export const runtime = "nodejs";

/** El valor hora de los conductores, con su historial (también lo anulado). */
export async function GET(request: Request) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const tarifas = await listarTarifas(connection);
      return NextResponse.json({ tarifas, hoy: diaColombia(new Date()) });
    } finally {
      connection.release();
    }
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/tarifas GET error:", err);
    return NextResponse.json({ error: "No se pudo cargar el valor hora de los conductores" }, { status: 500 });
  }
}

/** Le pone a un conductor un valor hora desde una fecha. Si ya tenía uno ese mismo día, lo reemplaza. */
export async function POST(request: Request) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await request.json().catch(() => null);
  const validado = validarTarifa(body, diaColombia(new Date()));
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const tarifa = await fijarTarifa(connection, validado.data, { email: auth.email, nombre: auth.nombre });
      return NextResponse.json({ tarifa }, { status: 201 });
    } finally {
      connection.release();
    }
  } catch (error) {
    const status = statusDeError(error);
    if (status) return NextResponse.json({ error: (error as Error).message }, { status });
    if (esChoqueDeConcurrencia(error)) return NextResponse.json({ error: MENSAJE_CHOQUE }, { status: 409 });
    console.error("/api/rutas/tarifas POST error:", error);
    return NextResponse.json({ error: "No se pudo guardar el valor hora" }, { status: 500 });
  }
}
