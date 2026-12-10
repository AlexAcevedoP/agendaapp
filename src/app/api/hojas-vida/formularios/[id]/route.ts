import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { idDeRuta, leerJson, respuestaDeError } from "@/lib/pqrs/api";
import { ErrorPqrs } from "@/lib/pqrs/consultas";
import { entrarHojasVida } from "@/lib/hojas-vida/api";
import { cargarFormulariosHv, guardarFormularioHv } from "@/lib/hojas-vida/consultas";
import { validarFormularioHv } from "@/lib/hojas-vida/validar";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  const auth = await entrarHojasVida(request);
  if (auth instanceof NextResponse) return auth;

  const id = idDeRuta((await params).id);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const validado = validarFormularioHv(await leerJson(request));
  if (!validado.ok) return NextResponse.json({ error: validado.error }, { status: 400 });

  const conn = await getDbPool().getConnection();
  try {
    await conn.beginTransaction();
    const [existe] = await conn.query(`SELECT id FROM hv_formularios WHERE id = ? FOR UPDATE`, [id]);
    if ((existe as any[]).length === 0) throw new ErrorPqrs("La hoja de vida no existe.", 404);
    await guardarFormularioHv(conn, validado.valor, auth.email, id);
    await conn.commit();
    const [formulario] = await cargarFormulariosHv(conn, id);
    return NextResponse.json({ formulario });
  } catch (error) {
    await conn.rollback();
    return respuestaDeError(error, "/api/hojas-vida/formularios/[id] PUT");
  } finally {
    conn.release();
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const auth = await entrarHojasVida(request);
  if (auth instanceof NextResponse) return auth;

  const id = idDeRuta((await params).id);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  try {
    const pool = getDbPool();
    const [envios] = await pool.query(`SELECT COUNT(*) AS n FROM hv_envios WHERE formulario_id = ?`, [id]);
    const total = Number((envios as any[])[0]?.n ?? 0);
    if (total > 0) {
      throw new ErrorPqrs(
        `Ya se diligenció ${total} vez${total === 1 ? "" : "es"}. Desactívala para ocultarla sin perder el historial.`,
        409
      );
    }
    const [res] = await pool.query(`DELETE FROM hv_formularios WHERE id = ?`, [id]);
    if ((res as { affectedRows: number }).affectedRows === 0) throw new ErrorPqrs("La hoja de vida no existe.", 404);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return respuestaDeError(error, "/api/hojas-vida/formularios/[id] DELETE");
  }
}
