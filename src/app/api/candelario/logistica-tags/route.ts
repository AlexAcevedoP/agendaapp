import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import {
  asegurarTablaEntradas,
  parsearEntradaLogistica as parseEntry,
  type EntradaLogistica as LogisticaEntry,
} from "@/lib/logistica-tags-db";

export const runtime = 'nodejs';

const ensureTable = () => asegurarTablaEntradas(getDbPool());

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const keys = (searchParams.get('keys') || '')
      .split(',')
      .map(s => s.trim().toUpperCase())
      .filter(Boolean);
    if (keys.length === 0) return NextResponse.json({ data: {} });

    await ensureTable();
    const pool = getDbPool();

    const placeholders = keys.map(() => '?').join(',');
    const [rows] = await pool.query(
      `SELECT event_key, tags FROM candelario_logistica_tags WHERE event_key IN (${placeholders})`,
      keys
    );

    const data: Record<string, LogisticaEntry> = {};
    (rows as any[]).forEach(r => {
      const key = String(r.event_key).toUpperCase();
      data[key] = parseEntry(r.tags);
    });
    return NextResponse.json({ data });
  } catch (err: any) {
    console.error('/api/candelario/logistica-tags GET error:', err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const key = String(body?.key || '').trim().toUpperCase();
    const tags = Array.isArray(body?.tags)
      ? (body.tags as unknown[]).filter((t): t is string => typeof t === 'string')
      : [];
    const colorTag = typeof body?.colorTag === 'string' && body.colorTag ? body.colorTag : null;
    if (!key) return NextResponse.json({ error: true, message: 'key requerida' }, { status: 400 });

    await ensureTable();
    const pool = getDbPool();

    const serialized = JSON.stringify({ tags, colorTag } as LogisticaEntry);
    await pool.query(
      `INSERT INTO candelario_logistica_tags (event_key, tags)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE tags = VALUES(tags)`,
      [key, serialized]
    );

    const [rows] = await pool.query(
      `SELECT tags FROM candelario_logistica_tags WHERE event_key = ? LIMIT 1`,
      [key]
    );
    const stored = parseEntry((rows as any[])[0]?.tags);
    const sameTags =
      stored.tags.length === tags.length &&
      [...stored.tags].sort().join('|') === [...tags].sort().join('|');
    const sameColor = (stored.colorTag || null) === (colorTag || null);
    if (!sameTags || !sameColor) {
      return NextResponse.json(
        { error: true, message: 'No se pudo confirmar el guardado en la base de datos' },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, persisted: true, key, tags: stored.tags, colorTag: stored.colorTag });
  } catch (err: any) {
    console.error('/api/candelario/logistica-tags PUT error:', err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
