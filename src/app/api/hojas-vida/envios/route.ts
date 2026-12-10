import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { respuestaDeError } from "@/lib/pqrs/api";
import { entrarHojasVida } from "@/lib/hojas-vida/api";
import { cargarEnviosHv, MAX_ENVIOS_HV } from "@/lib/hojas-vida/consultas";

export const runtime = "nodejs";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const auth = await entrarHojasVida(request);
  if (auth instanceof NextResponse) return auth;

  const sp = new URL(request.url).searchParams;
  const formulario = Number(sp.get("formulario"));
  const desde = sp.get("desde");
  const hasta = sp.get("hasta");
  try {
    const envios = await cargarEnviosHv(getDbPool(), {
      formularioId: Number.isInteger(formulario) && formulario > 0 ? formulario : null,
      q: (sp.get("q") ?? "").trim().slice(0, 100),
      desde: desde && FECHA.test(desde) ? desde : null,
      hasta: hasta && FECHA.test(hasta) ? hasta : null,
    });
    return NextResponse.json({ envios, limite: MAX_ENVIOS_HV });
  } catch (error) {
    return respuestaDeError(error, "/api/hojas-vida/envios GET");
  }
}
