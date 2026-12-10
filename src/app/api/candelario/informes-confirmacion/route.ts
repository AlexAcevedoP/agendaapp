import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

async function ensureTable() {
  const pool = getDbPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS candelario_informes_confirmacion (
      event_key VARCHAR(64) PRIMARY KEY,
      confirmado TINYINT(1) NOT NULL DEFAULT 0,
      confirmado_por_email VARCHAR(255) NULL,
      confirmado_por_nombre VARCHAR(255) NULL,
      confirmado_en DATETIME NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  `);
}

function normalizeKey(raw: string) {
  const k = String(raw || '').trim().toUpperCase();
  if (!k) return '';
  return k.startsWith('COT-') ? k : `COT-${k}`;
}

function mapRow(r: any) {
  return {
    confirmado: !!r.confirmado,
    confirmadoPorEmail: r.confirmado_por_email || null,
    confirmadoPorNombre: r.confirmado_por_nombre || null,
    confirmadoEn: r.confirmado_en ? new Date(r.confirmado_en).toISOString() : null,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const keys = (searchParams.get('keys') || '')
      .split(',')
      .map(normalizeKey)
      .filter(Boolean);
    if (keys.length === 0) return NextResponse.json({ data: {} });

    await ensureTable();
    const pool = getDbPool();

    const uniq = Array.from(new Set(keys));
    const placeholders = uniq.map(() => '?').join(',');
    const [rows] = await pool.query(
      `SELECT * FROM candelario_informes_confirmacion WHERE UPPER(event_key) IN (${placeholders})`,
      uniq
    );

    const data: Record<string, any> = {};
    (rows as any[]).forEach(r => {
      data[String(r.event_key).toUpperCase()] = mapRow(r);
    });
    return NextResponse.json({ data });
  } catch (err: any) {
    console.error('/api/candelario/informes-confirmacion GET error:', err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const key = normalizeKey(body?.key);
    if (!key) return NextResponse.json({ error: true, message: 'key requerida' }, { status: 400 });

    const email = String(body?.confirmadoPorEmail || '').trim().slice(0, 255) || null;
    const nombre = String(body?.confirmadoPorNombre || '').trim().slice(0, 255) || email;
    if (!nombre) {
      return NextResponse.json({ error: true, message: 'Usuario no identificado' }, { status: 400 });
    }

    await ensureTable();
    const pool = getDbPool();

    const ahora = new Date();

    await pool.query(
      `INSERT INTO candelario_informes_confirmacion
         (event_key, confirmado, confirmado_por_email, confirmado_por_nombre, confirmado_en)
       VALUES (?, 1, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         confirmado_por_email = IF(confirmado = 1, confirmado_por_email, VALUES(confirmado_por_email)),
         confirmado_por_nombre = IF(confirmado = 1, confirmado_por_nombre, VALUES(confirmado_por_nombre)),
         confirmado_en = IF(confirmado = 1, confirmado_en, VALUES(confirmado_en)),
         confirmado = 1`,
      [key, email, nombre, ahora]
    );

    const [rows] = await pool.query(
      `SELECT * FROM candelario_informes_confirmacion WHERE event_key = ?`,
      [key]
    );
    const row = (rows as any[])[0];
    return NextResponse.json({ ok: true, key, data: row ? mapRow(row) : null });
  } catch (err: any) {
    console.error('/api/candelario/informes-confirmacion PUT error:', err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
