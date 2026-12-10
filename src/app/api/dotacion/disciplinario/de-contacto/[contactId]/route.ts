import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { disciplinarioDeContacto } from "@/lib/dotacion-disciplinario-db";
import { autenticar, responderError } from "../../../respuestas";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ contactId: string }> }) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const contactId = decodeURIComponent((await params).contactId).trim();
  if (!contactId) return NextResponse.json({ error: "Falta el contacto." }, { status: 400 });
  try {
    return NextResponse.json(await disciplinarioDeContacto(getDbPool(), contactId));
  } catch (error) {
    return responderError(
      error,
      "/api/dotacion/disciplinario/de-contacto/:contactId GET:",
      "No se pudo cargar el control disciplinario del contacto"
    );
  }
}
