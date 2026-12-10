import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { validarArticulo } from "@/lib/dotacion-inventario";
import { actualizarArticulo, archivarArticulo } from "@/lib/dotacion-inventario-db";
import { autenticar, idNumerico, responderError } from "../../respuestas";

export const runtime = "nodejs";

/** Cambia el artículo, o lo archiva / restaura con `{ archivado: true | false }`. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "Ese artículo no existe." }, { status: 404 });
  const body = await request.json().catch(() => null);
  try {
    if (body && typeof body.archivado === "boolean" && Object.keys(body).length === 1) {
      await archivarArticulo(getDbPool(), id, body.archivado, auth);
      return NextResponse.json({ ok: true });
    }
    const validado = validarArticulo(body);
    if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });
    await actualizarArticulo(getDbPool(), id, validado.data, auth);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/inventario/:id PATCH:", "No se pudo guardar el artículo");
  }
}
