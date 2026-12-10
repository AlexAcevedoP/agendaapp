import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { entrarPqrs, leerJson, respuestaDeError } from "@/lib/pqrs/api";
import { cargarFormularios, guardarFormulario, ErrorPqrs } from "@/lib/pqrs/consultas";
import { LIMITES } from "@/lib/pqrs/tipos";
import { validarFormulario } from "@/lib/pqrs/validar";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await entrarPqrs(request);
  if (auth instanceof NextResponse) return auth;

  try {
    const formularios = await cargarFormularios(getDbPool());
    return NextResponse.json({ formularios });
  } catch (error) {
    return respuestaDeError(error, "/api/pqrs/formularios GET");
  }
}

export async function POST(request: Request) {
  const auth = await entrarPqrs(request);
  if (auth instanceof NextResponse) return auth;

  const validado = validarFormulario(await leerJson(request));
  if (!validado.ok) return NextResponse.json({ error: validado.error }, { status: 400 });

  const conn = await getDbPool().getConnection();
  try {
    await conn.beginTransaction();
    const [total] = await conn.query(`SELECT COUNT(*) AS n FROM pqrs_formularios`);
    if (Number((total as any[])[0]?.n ?? 0) >= LIMITES.formularios) {
      throw new ErrorPqrs(`Se admiten hasta ${LIMITES.formularios} formularios.`, 409);
    }
    const id = await guardarFormulario(conn, validado.valor, auth.email, null);
    await conn.commit();

    const [formulario] = await cargarFormularios(conn, id);
    return NextResponse.json({ formulario }, { status: 201 });
  } catch (error) {
    await conn.rollback();
    return respuestaDeError(error, "/api/pqrs/formularios POST");
  } finally {
    conn.release();
  }
}
