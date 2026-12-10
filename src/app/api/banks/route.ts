import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export async function GET() {
  try {
    const pool = getDbPool();
    const [rows] = await pool.query(`SELECT id, name FROM banks ORDER BY name ASC`);
    return NextResponse.json(rows);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body?.name || "").trim().toUpperCase();
    if (!name) return NextResponse.json({ error: "name requerido" }, { status: 400 });
    const pool = getDbPool();
    const [result]: any = await pool.query(`INSERT INTO banks (name) VALUES (?)`, [name]);
    return NextResponse.json({ id: result.insertId, name });
  } catch (e: any) {
    if ((e?.code || "").toString().toUpperCase() === "ER_DUP_ENTRY") {
      return NextResponse.json({ error: "duplicado" }, { status: 409 });
    }
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
