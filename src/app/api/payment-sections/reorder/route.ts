import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../../lib/notify-programacion-pagos";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { orderedIds } = body as { orderedIds?: number[] };
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return NextResponse.json({ error: "orderedIds es requerido" }, { status: 400 });
    }

    const pool = getDbPool();
    try {
      await pool.query(`ALTER TABLE payment_sections ADD COLUMN sort_order INT DEFAULT 0`);
    } catch {}

    await Promise.all(
      orderedIds.map((id, idx) =>
        pool.query(`UPDATE payment_sections SET sort_order = ? WHERE id = ?`, [idx + 1, Number(id)])
      )
    );

    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
