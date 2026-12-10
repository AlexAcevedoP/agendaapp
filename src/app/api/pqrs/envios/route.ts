import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { entrarPqrs, respuestaDeError } from "@/lib/pqrs/api";
import { cargarEnvios, contarPorEstado, MAX_ENVIOS, type FiltrosEnvios } from "@/lib/pqrs/consultas";
import { esEstadoEnvio } from "@/lib/pqrs/tipos";

export const runtime = "nodejs";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const auth = await entrarPqrs(request);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const estado = sp.get("estado");
  const formulario = Number(sp.get("formulario"));
  const desde = sp.get("desde");
  const hasta = sp.get("hasta");

  const filtros: FiltrosEnvios = {
    estado: estado === "abiertos" ? "abiertos" : esEstadoEnvio(estado) ? estado : null,
    formularioId: Number.isInteger(formulario) && formulario > 0 ? formulario : null,
    urgente: sp.get("urgente") === "1",
    q: (sp.get("q") ?? "").trim().slice(0, 100),
    desde: desde && FECHA.test(desde) ? desde : null,
    hasta: hasta && FECHA.test(hasta) ? hasta : null,
  };

  try {
    const pool = getDbPool();
    const [envios, conteo] = await Promise.all([cargarEnvios(pool, filtros), contarPorEstado(pool)]);
    return NextResponse.json({ envios, conteo, limite: MAX_ENVIOS });
  } catch (error) {
    return respuestaDeError(error, "/api/pqrs/envios GET");
  }
}
