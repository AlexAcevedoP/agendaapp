import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { entrarPqrs, idDeRuta, leerJson, respuestaDeError } from "@/lib/pqrs/api";
import { cargarEnvio, registrarSeguimiento, ErrorPqrs } from "@/lib/pqrs/consultas";
import { esEstadoEnvio, LIMITES, type EstadoEnvio } from "@/lib/pqrs/tipos";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const auth = await entrarPqrs(request);
  if (auth instanceof NextResponse) return auth;

  const id = idDeRuta((await params).id);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  try {
    const envio = await cargarEnvio(getDbPool(), id);
    if (!envio) return NextResponse.json({ error: "El envío no existe." }, { status: 404 });
    return NextResponse.json({ envio });
  } catch (error) {
    return respuestaDeError(error, "/api/pqrs/envios/[id] GET");
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const auth = await entrarPqrs(request);
  if (auth instanceof NextResponse) return auth;

  const id = idDeRuta((await params).id);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const body = ((await leerJson(request)) ?? {}) as { estado?: unknown; respuestaPublica?: unknown };

  let estado: EstadoEnvio | undefined;
  if (body.estado !== undefined) {
    if (!esEstadoEnvio(body.estado)) return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
    estado = body.estado;
  }

  let respuesta: string | null | undefined;
  if (body.respuestaPublica !== undefined) {
    if (body.respuestaPublica !== null && typeof body.respuestaPublica !== "string") {
      return NextResponse.json({ error: "La respuesta no es válida." }, { status: 400 });
    }
    respuesta = (body.respuestaPublica ?? "").trim() || null;
    if (respuesta && respuesta.length > LIMITES.respuestaPublica) {
      return NextResponse.json(
        { error: `La respuesta admite hasta ${LIMITES.respuestaPublica} caracteres.` },
        { status: 400 }
      );
    }
  }

  if (estado === undefined && respuesta === undefined) {
    return NextResponse.json({ error: "No llegó ningún cambio." }, { status: 400 });
  }

  const autor = { email: auth.email, nombre: auth.nombre };
  const conn = await getDbPool().getConnection();
  try {
    await conn.beginTransaction();
    const [filas] = await conn.query(
      `SELECT estado, anonimo, respuesta_publica FROM pqrs_envios WHERE id = ? FOR UPDATE`,
      [id]
    );
    const actual = (filas as any[])[0];
    if (!actual) throw new ErrorPqrs("El envío no existe.", 404);

    if (estado !== undefined && estado !== actual.estado) {
      await conn.query(
        `UPDATE pqrs_envios SET estado = ?, updated_at = UTC_TIMESTAMP(), updated_by = ? WHERE id = ?`,
        [estado, auth.email, id]
      );
      await registrarSeguimiento(
        conn,
        id,
        { tipo: "estado", estadoAnterior: esEstadoEnvio(actual.estado) ? actual.estado : null, estadoNuevo: estado },
        autor
      );
    }

    if (respuesta !== undefined && respuesta !== (actual.respuesta_publica ?? null)) {
      if (actual.anonimo && respuesta) {
        throw new ErrorPqrs("Es un envío anónimo: no hay a quién mostrarle la respuesta. Usa una nota interna.", 409);
      }
      await conn.query(
        `UPDATE pqrs_envios
         SET respuesta_publica = ?,
             respondido_at = CASE WHEN ? IS NULL THEN NULL ELSE UTC_TIMESTAMP() END,
             respondido_por = ?,
             updated_at = UTC_TIMESTAMP(), updated_by = ?
         WHERE id = ?`,
        [respuesta, respuesta, respuesta ? auth.email : null, auth.email, id]
      );
      await registrarSeguimiento(
        conn,
        id,
        { tipo: "respuesta", detalle: respuesta ?? "Se quitó la respuesta al prestador." },
        autor
      );
    }

    await conn.commit();
    const envio = await cargarEnvio(conn, id);
    return NextResponse.json({ envio });
  } catch (error) {
    await conn.rollback();
    return respuestaDeError(error, "/api/pqrs/envios/[id] PATCH");
  } finally {
    conn.release();
  }
}
