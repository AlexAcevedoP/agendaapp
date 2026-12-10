import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { eliminarRevisionCamisas } from "@/lib/dotacion-db";
import { autenticar, idNumerico, responderError } from "../../respuestas";

export const runtime = "nodejs";

/** Elimina una revisión de camisas que quedó mal. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "Esa revisión no existe." }, { status: 404 });
  try {
    await eliminarRevisionCamisas(getDbPool(), id, auth);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/camisas/:id DELETE:", "No se pudo eliminar la revisión");
  }
}
