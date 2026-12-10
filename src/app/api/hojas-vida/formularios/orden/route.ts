import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { leerJson, respuestaDeError } from "@/lib/pqrs/api";
import { ErrorPqrs } from "@/lib/pqrs/consultas";
import { entrarHojasVida } from "@/lib/hojas-vida/api";

export const runtime = "nodejs";

export async function PUT(request: Request) {
  const auth = await entrarHojasVida(request);
  if (auth instanceof NextResponse) return auth;

  const body = (await leerJson(request)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body.ids : [];
  if (ids.length === 0 || !ids.every((x) => Number.isInteger(x) && (x as number) > 0) || new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: "El orden no es válido." }, { status: 400 });
  }

  const conn = await getDbPool().getConnection();
  try {
    await conn.beginTransaction();
    const [filas] = await conn.query(`SELECT id FROM hv_formularios`);
    const existentes = new Set((filas as any[]).map((r) => Number(r.id)));
    if (existentes.size !== ids.length || !ids.every((x) => existentes.has(x as number))) {
      throw new ErrorPqrs("La lista cambió mientras la ordenabas. Recarga e intenta de nuevo.", 409);
    }
    for (const [orden, id] of ids.entries()) {
      await conn.query(`UPDATE hv_formularios SET orden = ?, updated_at = UTC_TIMESTAMP(), updated_by = ? WHERE id = ?`, [orden, auth.email, id]);
    }
    await conn.commit();
    return NextResponse.json({ ok: true });
  } catch (error) {
    await conn.rollback();
    return respuestaDeError(error, "/api/hojas-vida/formularios/orden PUT");
  } finally {
    conn.release();
  }
}
