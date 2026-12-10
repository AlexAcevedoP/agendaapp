import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { asegurarTablaContratos, eliminarPlantilla, guardarPlantilla, listarPlantillas, otroHabilitado } from "@/lib/contratos-prestadores/db";
import { validarPlantillaContrato } from "@/lib/contratos-prestadores/validar";
import { autenticar, idNumerico, responderError } from "../../dotacion/respuestas";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

const noExiste = () => NextResponse.json({ error: "El contrato ya no existe." }, { status: 404 });

export async function PUT(request: Request, { params }: Params) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  const validado = validarPlantillaContrato(await request.json().catch(() => null));
  if (!validado.ok) return NextResponse.json({ error: validado.error }, { status: 400 });
  try {
    const pool = getDbPool();
    await asegurarTablaContratos(pool);
    const otro = validado.valor.activo ? await otroHabilitado(pool, validado.valor.anio, id) : null;
    if (otro) {
      return NextResponse.json(
        { error: `«${otro}» ya está habilitado para ${validado.valor.anio}. Deshabilítalo primero: solo puede haber uno por año.` },
        { status: 409 }
      );
    }
    if ((await guardarPlantilla(pool, validado.valor, auth.email, id)) === null) return noExiste();
    const [plantilla] = await listarPlantillas(pool, id);
    return NextResponse.json({ plantilla });
  } catch (error) {
    return responderError(error, "/api/contratos-prestadores/[id] PUT:", "No se pudo guardar el contrato");
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const id = idNumerico((await params).id);
  if (!id) return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  try {
    const pool = getDbPool();
    await asegurarTablaContratos(pool);
    return (await eliminarPlantilla(pool, id)) ? NextResponse.json({ ok: true }) : noExiste();
  } catch (error) {
    return responderError(error, "/api/contratos-prestadores/[id] DELETE:", "No se pudo eliminar el contrato");
  }
}
