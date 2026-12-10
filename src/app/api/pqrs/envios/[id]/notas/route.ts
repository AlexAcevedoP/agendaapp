import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { entrarPqrs, idDeRuta, leerJson, respuestaDeError } from "@/lib/pqrs/api";
import { cargarEnvio, registrarSeguimiento, ErrorPqrs } from "@/lib/pqrs/consultas";
import { LIMITES } from "@/lib/pqrs/tipos";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await entrarPqrs(request);
  if (auth instanceof NextResponse) return auth;

  const id = idDeRuta((await params).id);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const body = ((await leerJson(request)) ?? {}) as { detalle?: unknown };
  const detalle = typeof body.detalle === "string" ? body.detalle.trim() : "";
  if (!detalle) return NextResponse.json({ error: "Escribe la nota." }, { status: 400 });
  if (detalle.length > LIMITES.nota) {
    return NextResponse.json({ error: `La nota admite hasta ${LIMITES.nota} caracteres.` }, { status: 400 });
  }

  try {
    const pool = getDbPool();
    const [existe] = await pool.query(`SELECT id FROM pqrs_envios WHERE id = ?`, [id]);
    if ((existe as any[]).length === 0) throw new ErrorPqrs("El envío no existe.", 404);

    await registrarSeguimiento(pool, id, { tipo: "nota", detalle }, { email: auth.email, nombre: auth.nombre });
    const envio = await cargarEnvio(pool, id);
    return NextResponse.json({ envio }, { status: 201 });
  } catch (error) {
    return respuestaDeError(error, "/api/pqrs/envios/[id]/notas POST");
  }
}
