import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../../lib/notify-programacion-pagos";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });

    const body = await req.json();
    const name = (body?.name ?? "").toString().trim();
    const color: string | null = body?.color ?? null;
    if (!name) return NextResponse.json({ error: "name requerido" }, { status: 400 });

    const pool = getDbPool();
    await pool.query(`UPDATE payment_groups SET name = ?, color = ? WHERE id = ?`, [name, color, id]);
    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ id, name, color });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
