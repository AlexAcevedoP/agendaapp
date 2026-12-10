import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { validarNuevoPlan } from "@/lib/dotacion-disciplinario";
import { crearPlan, listarPlanes } from "@/lib/dotacion-disciplinario-db";
import { enTransaccion } from "@/lib/dotacion-db";
import { autenticar, responderError } from "../respuestas";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json({ planes: await listarPlanes(getDbPool()) });
  } catch (error) {
    return responderError(error, "/api/dotacion/disciplinario GET:", "No se pudieron cargar los planes disciplinarios");
  }
}

export async function POST(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const validado = validarNuevoPlan(await request.json().catch(() => null));
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });
  try {
    const id = await enTransaccion(getDbPool(), (conn) => crearPlan(conn, validado.data, auth));
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    return responderError(error, "/api/dotacion/disciplinario POST:", "No se pudo iniciar el plan");
  }
}
