import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { asegurarEsquemaRecurrentes } from "@/lib/pagos-recurrentes-db";
import { camposPlantilla } from "../campos";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, ctx: Ctx) {
  try {
    const id = Number((await ctx.params).id);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });
    const campos = camposPlantilla(await req.json());
    if ("error" in campos) return NextResponse.json({ error: campos.error }, { status: 400 });

    const pool = getDbPool();
    await asegurarEsquemaRecurrentes(pool);
    const columnas = Object.keys(campos.valores);
    const [result]: any = await pool.query(
      `UPDATE payment_recurrences SET ${columnas.map((c) => `${c} = ?`).join(", ")} WHERE id = ? AND deleted_at IS NULL`,
      [...Object.values(campos.valores), id]
    );
    if (!result.affectedRows) return NextResponse.json({ error: "No existe" }, { status: 404 });
    return NextResponse.json({ id });
  } catch (e: any) {
    console.error("payment-recurrences PUT:", e);
    return NextResponse.json({ error: "No se pudo guardar el pago recurrente" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const id = Number((await ctx.params).id);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });
    const pool = getDbPool();
    await asegurarEsquemaRecurrentes(pool);
    // Borrado lógico: los pagos ya generados se quedan en la tabla.
    await pool.query(`UPDATE payment_recurrences SET deleted_at = UTC_TIMESTAMP(), activo = 0 WHERE id = ?`, [id]);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("payment-recurrences DELETE:", e);
    return NextResponse.json({ error: "No se pudo eliminar el pago recurrente" }, { status: 500 });
  }
}
