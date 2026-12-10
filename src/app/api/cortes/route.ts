import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureCortesSchema } from "@/lib/migrations/cortes";
import { notifyControlPagosChange } from "@/../lib/notify-control-pagos";

export async function GET() {
  try {
    await ensureCortesSchema();
    const pool = getDbPool();
    const [rows] = await pool.query(`SELECT id, name FROM cortes ORDER BY created_at DESC`);
    return NextResponse.json(rows);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureCortesSchema();
    const body = await req.json();
    const name = String(body?.name || "").trim();
    if (!name) return NextResponse.json({ error: "name requerido" }, { status: 400 });
    const pool = getDbPool();

    const [existing]: any = await pool.query(
      `SELECT id FROM cortes WHERE LOWER(name) = LOWER(?) LIMIT 1`,
      [name]
    );
    if (existing.length > 0) {
      return NextResponse.json({ error: "Ya existe un corte con ese nombre" }, { status: 409 });
    }

    const [result]: any = await pool.query(`INSERT INTO cortes (name) VALUES (?)`, [name]);
    return NextResponse.json({ id: result.insertId, name });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id requerido" }, { status: 400 });
    const pool = getDbPool();
    await pool.query(`UPDATE app_fd_cuenta_cobro SET corte_id = NULL WHERE corte_id = ?`, [id]);
    await pool.query(`UPDATE payments_control SET corte_id = NULL WHERE corte_id = ?`, [id]);
    await pool.query(`DELETE FROM cortes WHERE id = ?`, [id]);
    notifyControlPagosChange();
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
