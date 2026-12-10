import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { entrarPqrs, respuestaDeError } from "@/lib/pqrs/api";
import { contarPendientes } from "@/lib/pqrs/consultas";

export const runtime = "nodejs";

// Contador del menú: envíos que aún no tienen cierre (nuevo o en revisión).
export async function GET(request: Request) {
  const auth = await entrarPqrs(request);
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json({ pendientes: await contarPendientes(getDbPool()) });
  } catch (error) {
    return respuestaDeError(error, "/api/pqrs/pendientes GET");
  }
}
