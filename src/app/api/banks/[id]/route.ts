import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });

    const pool = getDbPool();
    await pool.query(`DELETE FROM banks WHERE id = ?`, [id]);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
