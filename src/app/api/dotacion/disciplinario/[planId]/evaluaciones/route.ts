import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { validarEvaluacion } from "@/lib/dotacion-disciplinario";
import { registrarEvaluacion } from "@/lib/dotacion-disciplinario-db";
import { enTransaccion } from "@/lib/dotacion-db";
import { autenticar, idNumerico, responderError } from "../../../respuestas";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ planId: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const planId = idNumerico((await params).planId);
  if (!planId) return NextResponse.json({ error: "Ese plan no existe." }, { status: 404 });
  const validado = validarEvaluacion(await request.json().catch(() => null));
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });
  try {
    await enTransaccion(getDbPool(), (conn) => registrarEvaluacion(conn, planId, validado.data, auth));
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return responderError(error, "/api/dotacion/disciplinario/:planId/evaluaciones POST:", "No se pudo registrar la evaluación");
  }
}
