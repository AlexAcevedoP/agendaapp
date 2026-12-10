import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { leerJson, respuestaDeError } from "@/lib/pqrs/api";
import { ErrorPqrs } from "@/lib/pqrs/consultas";
import { entrarHojasVida } from "@/lib/hojas-vida/api";
import { cargarFormulariosHv, guardarFormularioHv } from "@/lib/hojas-vida/consultas";
import { LIMITES_HV } from "@/lib/hojas-vida/tipos";
import { validarFormularioHv } from "@/lib/hojas-vida/validar";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await entrarHojasVida(request);
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json({ formularios: await cargarFormulariosHv(getDbPool()) });
  } catch (error) {
    return respuestaDeError(error, "/api/hojas-vida/formularios GET");
  }
}

export async function POST(request: Request) {
  const auth = await entrarHojasVida(request);
  if (auth instanceof NextResponse) return auth;

  const validado = validarFormularioHv(await leerJson(request));
  if (!validado.ok) return NextResponse.json({ error: validado.error }, { status: 400 });

  const conn = await getDbPool().getConnection();
  try {
    await conn.beginTransaction();
    const [total] = await conn.query(`SELECT COUNT(*) AS n FROM hv_formularios`);
    if (Number((total as any[])[0]?.n ?? 0) >= LIMITES_HV.formularios) {
      throw new ErrorPqrs(`Se admiten hasta ${LIMITES_HV.formularios} hojas de vida.`, 409);
    }
    const id = await guardarFormularioHv(conn, validado.valor, auth.email, null);
    await conn.commit();
    const [formulario] = await cargarFormulariosHv(conn, id);
    return NextResponse.json({ formulario }, { status: 201 });
  } catch (error) {
    await conn.rollback();
    return respuestaDeError(error, "/api/hojas-vida/formularios POST");
  } finally {
    conn.release();
  }
}
