import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { asegurarTablaContratos, contarPlantillas, guardarPlantilla, listarPlantillas, otroHabilitado } from "@/lib/contratos-prestadores/db";
import { LIMITES_CONTRATO } from "@/lib/contratos-prestadores/tipos";
import { validarPlantillaContrato } from "@/lib/contratos-prestadores/validar";
import { autenticar, responderError } from "../dotacion/respuestas";

export const runtime = "nodejs";

/** Contactos Prestadores › Contratos: los contratos que van a llenar los prestadores. */
export async function GET(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  try {
    const pool = getDbPool();
    await asegurarTablaContratos(pool);
    return NextResponse.json({ plantillas: await listarPlantillas(pool) });
  } catch (error) {
    return responderError(error, "/api/contratos-prestadores GET:", "No se pudieron cargar los contratos");
  }
}

export async function POST(request: Request) {
  const auth = await autenticar(request);
  if (auth instanceof NextResponse) return auth;
  const validado = validarPlantillaContrato(await request.json().catch(() => null));
  if (!validado.ok) return NextResponse.json({ error: validado.error }, { status: 400 });
  try {
    const pool = getDbPool();
    await asegurarTablaContratos(pool);
    if ((await contarPlantillas(pool)) >= LIMITES_CONTRATO.plantillas) {
      return NextResponse.json({ error: `Se admiten hasta ${LIMITES_CONTRATO.plantillas} contratos.` }, { status: 409 });
    }
    const otro = validado.valor.activo ? await otroHabilitado(pool, validado.valor.anio, null) : null;
    if (otro) {
      return NextResponse.json(
        { error: `«${otro}» ya está habilitado para ${validado.valor.anio}. Deshabilítalo primero: solo puede haber uno por año.` },
        { status: 409 }
      );
    }
    const id = await guardarPlantilla(pool, validado.valor, auth.email, null);
    const [plantilla] = await listarPlantillas(pool, id ?? 0);
    return NextResponse.json({ plantilla }, { status: 201 });
  } catch (error) {
    return responderError(error, "/api/contratos-prestadores POST:", "No se pudo guardar el contrato");
  }
}
