import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { entrarPqrs, idDeRuta, leerJson, respuestaDeError } from "@/lib/pqrs/api";
import { cargarFormularios, guardarFormulario, ErrorPqrs } from "@/lib/pqrs/consultas";
import { validarFormulario } from "@/lib/pqrs/validar";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  const auth = await entrarPqrs(request);
  if (auth instanceof NextResponse) return auth;

  const id = idDeRuta((await params).id);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const validado = validarFormulario(await leerJson(request));
  if (!validado.ok) return NextResponse.json({ error: validado.error }, { status: 400 });

  const conn = await getDbPool().getConnection();
  try {
    await conn.beginTransaction();
    const [existe] = await conn.query(`SELECT id FROM pqrs_formularios WHERE id = ? FOR UPDATE`, [id]);
    if ((existe as any[]).length === 0) throw new ErrorPqrs("El formulario no existe.", 404);

    await guardarFormulario(conn, validado.valor, auth.email, id);
    await conn.commit();

    const [formulario] = await cargarFormularios(conn, id);
    return NextResponse.json({ formulario });
  } catch (error) {
    await conn.rollback();
    return respuestaDeError(error, "/api/pqrs/formularios/[id] PUT");
  } finally {
    conn.release();
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const auth = await entrarPqrs(request);
  if (auth instanceof NextResponse) return auth;

  const id = idDeRuta((await params).id);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  try {
    const pool = getDbPool();
    const [envios] = await pool.query(`SELECT COUNT(*) AS n FROM pqrs_envios WHERE formulario_id = ?`, [id]);
    const total = Number((envios as any[])[0]?.n ?? 0);
    if (total > 0) {
      throw new ErrorPqrs(
        `Tiene ${total} envío${total === 1 ? "" : "s"}. Desactívalo para ocultarlo sin perder el historial.`,
        409
      );
    }
    const [res] = await pool.query(`DELETE FROM pqrs_formularios WHERE id = ?`, [id]);
    if ((res as { affectedRows: number }).affectedRows === 0) {
      throw new ErrorPqrs("El formulario no existe.", 404);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return respuestaDeError(error, "/api/pqrs/formularios/[id] DELETE");
  }
}
