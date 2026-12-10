import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../lib/notify-programacion-pagos";

export async function GET(req: Request) {
  try {
    const pool = getDbPool();
    const url = new URL(req.url);
    const sectionId = url.searchParams.get("sectionId");
    if (sectionId) {
      const [rows] = await pool.query(`SELECT id, name, color, section_id AS sectionId FROM payment_groups WHERE section_id = ? ORDER BY created_at DESC`, [Number(sectionId)]);
      return NextResponse.json(rows);
    }
    const [rows] = await pool.query(`SELECT id, name, color, section_id AS sectionId FROM payment_groups ORDER BY created_at DESC`);
    return NextResponse.json(rows);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body?.name || "").trim();
    const color = (body?.color ?? null) as string | null;
    const sectionId = body?.sectionId ? Number(body.sectionId) : null;
    if (!name) return NextResponse.json({ error: "name requerido" }, { status: 400 });
    if (!sectionId) return NextResponse.json({ error: "sectionId requerido" }, { status: 400 });
    const pool = getDbPool();
    const [result]: any = await pool.query(`INSERT INTO payment_groups (name, color, section_id) VALUES (?, ?, ?)`, [name, color, sectionId]);
    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ id: result.insertId, name, color, sectionId });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
