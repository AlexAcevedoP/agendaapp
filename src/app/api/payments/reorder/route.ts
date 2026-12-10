import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../../lib/notify-programacion-pagos";

export async function POST(req: Request) {
  try {
    const { updates } = await req.json();
    if (!Array.isArray(updates) || updates.length === 0) {
      return NextResponse.json({ error: "updates is required" }, { status: 400 });
    }

    const pool = getDbPool();
    const ids = updates.map((u: any) => Number(u.id));
    const cases = updates
      .map((u: any) => `WHEN ${Number(u.id)} THEN ${Number(u.sort_order)}`)
      .join(" ");

    await pool.query(
      `UPDATE payments SET sort_order = CASE id ${cases} END WHERE id IN (${ids.map(() => "?").join(",")})`,
      ids
    );

    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
