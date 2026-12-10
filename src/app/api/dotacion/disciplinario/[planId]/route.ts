import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { validarDecision } from "@/lib/dotacion-disciplinario";
import { decidirPlan, eliminarPlan } from "@/lib/dotacion-disciplinario-db";
import { enTransaccion } from "@/lib/dotacion-db";
import { autenticar, idNumerico, responderError } from "../../respuestas";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ planId: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const planId = idNumerico((await params).planId);
  if (!planId) return NextResponse.json({ error: "Ese plan no existe." }, { status: 404 });
  const validado = validarDecision(await request.json().catch(() => null));
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });
  try {
    await enTransaccion(getDbPool(), (conn) => decidirPlan(conn, planId, validado.data, auth));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/disciplinario/:planId PATCH:", "No se pudo guardar la decisión");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ planId: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const planId = idNumerico((await params).planId);
  if (!planId) return NextResponse.json({ error: "Ese plan no existe." }, { status: 404 });
  try {
    await enTransaccion(getDbPool(), (conn) => eliminarPlan(conn, planId, auth));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return responderError(error, "/api/dotacion/disciplinario/:planId DELETE:", "No se pudo eliminar el plan");
  }
}
