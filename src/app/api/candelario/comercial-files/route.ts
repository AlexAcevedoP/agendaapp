import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

async function ensureTable() {
  const pool = getDbPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS candelario_comercial_files (
      id VARCHAR(64) PRIMARY KEY,
      c_files JSON NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  `);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get('id') || '').trim().toUpperCase();
    if (!id) return NextResponse.json({ ok: true, data: null });

    await ensureTable();
    const pool = getDbPool();
    const [rows] = await pool.query(`SELECT * FROM candelario_comercial_files WHERE UPPER(id) = ?`, [id]);
    const row = (rows as any[])[0] || null;

    return NextResponse.json({ ok: true, data: row });
  } catch (err: any) {
    console.error('/api/candelario/comercial-files GET error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id || '').trim().toUpperCase();
    if (!id) return NextResponse.json({ ok: false, message: 'id requerido' }, { status: 400 });

    const files = Array.isArray(body?.files) ? body.files : [];
    const c_files = JSON.stringify(files);

    await ensureTable();
    const pool = getDbPool();

    await pool.query(
      `INSERT INTO candelario_comercial_files (id, c_files)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE
         c_files = VALUES(c_files)`,
      [id, c_files]
    );

    const [rows] = await pool.query(`SELECT * FROM candelario_comercial_files WHERE UPPER(id) = ?`, [id]);
    const row = (rows as any[])[0] || null;
    return NextResponse.json({ ok: true, data: row });
  } catch (err: any) {
    console.error('/api/candelario/comercial-files PUT error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
