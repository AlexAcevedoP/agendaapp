import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../../lib/notify-programacion-pagos";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const paymentIds: number[] = Array.isArray(body?.paymentIds) ? body.paymentIds.map((x: any) => Number(x)).filter(Boolean) : [];
    const groupIdInput = body?.groupId ? Number(body.groupId) : null;
    const name: string = (body?.name ?? "").trim();
    const color: string | null = body?.color ?? null;
    const sectionId: number | null = body?.sectionId ? Number(body.sectionId) : null;

    if (!paymentIds.length) return NextResponse.json({ error: "paymentIds requerido" }, { status: 400 });
    if (!sectionId) return NextResponse.json({ error: "sectionId requerido" }, { status: 400 });

    const pool = getDbPool();
    let groupId = groupIdInput;

    if (!groupId) {
      if (!name) return NextResponse.json({ error: "name requerido si no se envía groupId" }, { status: 400 });
      const [resCreate]: any = await pool.query(`INSERT INTO payment_groups (name, color, section_id) VALUES (?, ?, ?)`, [name, color, sectionId]);
      groupId = resCreate.insertId;
    }

    if (groupId) {
      const [[row]]: any = await pool.query(`SELECT section_id AS sectionId FROM payment_groups WHERE id = ?`, [groupId]);
      if (!row || Number(row.sectionId) !== Number(sectionId)) {
        return NextResponse.json({ error: "El grupo no pertenece a la sección indicada" }, { status: 400 });
      }
    }

    await pool.query(`UPDATE payments SET group_id = ? WHERE id IN (${paymentIds.map(() => '?').join(',')})`, [groupId, ...paymentIds]);

    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ ok: true, groupId });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
