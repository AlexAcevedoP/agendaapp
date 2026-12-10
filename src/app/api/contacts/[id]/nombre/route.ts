import { NextResponse } from "next/server";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { ErrorRenombrar, renombrarContacto, validarNombre } from "@/lib/renombrar-contacto";

export const runtime = "nodejs";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await autenticarPanel(request, "contactos-prestadores");
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await params;
  if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }
  const datos = validarNombre(body);
  if ("error" in datos) return NextResponse.json({ error: datos.error }, { status: 400 });

  try {
    const resultado = await renombrarContacto(id, datos, auth);
    return NextResponse.json({ success: true, ...resultado });
  } catch (error) {
    if (error instanceof ErrorRenombrar) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("PUT /api/contacts/:id/nombre:", error);
    const codigo = (error as any)?.code || (error as any)?.name || "error desconocido";
    return NextResponse.json({ error: `No se pudo guardar el nombre (${codigo}). Intenta de nuevo.` }, { status: 500 });
  }
}
