import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { generarRecurrentesEnSeccion } from "@/lib/pagos-recurrentes-db";
import { notifyProgPagosChange } from "../../../../../../lib/notify-programacion-pagos";

/** Agrega a la sección los pagos recurrentes de su periodo que aún no se hayan generado. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = Number((await ctx.params).id);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });
    const r = await generarRecurrentesEnSeccion(getDbPool(), id);
    if (!r.fechaSeccion) {
      return NextResponse.json({ error: "No se pudo leer la fecha de la sección" }, { status: 400 });
    }
    if (r.creados) notifyProgPagosChange().catch(() => {});
    return NextResponse.json(r);
  } catch (e: any) {
    console.error("payment-sections recurrentes:", e);
    return NextResponse.json({ error: "No se pudieron agregar los pagos recurrentes" }, { status: 500 });
  }
}
