import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { idItemDeClave } from "@/lib/checklist";
import {
  ErrorChecklist,
  desmarcarItemsComercial,
  leerMarcasChecklist,
  marcarItemsChecklist,
} from "@/lib/checklist-db";

export const runtime = 'nodejs';

const COLUMNAS_SOLO_MARCAR = [
  'poliza',
  'citacion',
  'hojaVida',
  'informeCliente',
  'whatsapp',
  'comercialAnticipo',
  'comercialCitacion',
  'comercialBaseDatos',
] as const;

const COLUMNAS_MARCAR_O_QUITAR = ['informeAprobacion', 'comercialIndumentaria', 'comercialRefrigeriosCafe'] as const;

const COLUMNAS = [
  'poliza',
  'citacion',
  'hojaVida',
  'informeCliente',
  'informeAprobacion',
  'whatsapp',
  'comercialAnticipo',
  'comercialCitacion',
  'comercialBaseDatos',
  'comercialIndumentaria',
  'comercialRefrigeriosCafe',
] as const;

async function ensureTable() {
  const pool = getDbPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS candelario_checks (
      event_key VARCHAR(64) PRIMARY KEY,
      poliza TINYINT(1) DEFAULT 0,
      citacion TINYINT(1) DEFAULT 0,
      hojaVida TINYINT(1) DEFAULT 0,
      informeCliente TINYINT(1) DEFAULT 0,
      informeAprobacion TINYINT(1) DEFAULT 0,
      whatsapp TINYINT(1) DEFAULT 0,
      comercialAnticipo TINYINT(1) DEFAULT 0,
      comercialCitacion TINYINT(1) DEFAULT 0,
      comercialBaseDatos TINYINT(1) DEFAULT 0,
      comercialIndumentaria TINYINT(1) DEFAULT 0,
      comercialRefrigeriosCafe TINYINT(1) DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  `);

  try {
    await pool.query(`ALTER TABLE candelario_checks ADD COLUMN IF NOT EXISTS whatsapp TINYINT(1) DEFAULT 0`);
  } catch {}

  try {
    await pool.query(`ALTER TABLE candelario_checks ADD COLUMN IF NOT EXISTS comercialAnticipo TINYINT(1) DEFAULT 0`);
  } catch {}
  try {
    await pool.query(`ALTER TABLE candelario_checks ADD COLUMN IF NOT EXISTS comercialCitacion TINYINT(1) DEFAULT 0`);
  } catch {}
  try {
    await pool.query(`ALTER TABLE candelario_checks ADD COLUMN IF NOT EXISTS comercialBaseDatos TINYINT(1) DEFAULT 0`);
  } catch {}
  try {
    await pool.query(`ALTER TABLE candelario_checks ADD COLUMN IF NOT EXISTS comercialIndumentaria TINYINT(1) DEFAULT 0`);
  } catch {}
  try {
    await pool.query(`ALTER TABLE candelario_checks ADD COLUMN IF NOT EXISTS comercialRefrigeriosCafe TINYINT(1) DEFAULT 0`);
  } catch {}
}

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
      `SELECT * FROM candelario_checks WHERE UPPER(event_key) IN (${placeholders})`,
      keys
    );

    const data: Record<string, any> = {};
    (rows as any[]).forEach(r => {
      const key = String(r.event_key).toUpperCase();
      data[key] = {
        poliza: !!r.poliza,
        citacion: !!r.citacion,
        hojaVida: !!r.hojaVida,
        informeCliente: !!r.informeCliente,
        informeAprobacion: !!r.informeAprobacion,
        whatsapp: !!r.whatsapp,
        comercialAnticipo: !!r.comercialAnticipo,
        comercialCitacion: !!r.comercialCitacion,
        comercialBaseDatos: !!r.comercialBaseDatos,
        comercialIndumentaria: !!r.comercialIndumentaria,
        comercialRefrigeriosCafe: !!r.comercialRefrigeriosCafe,
      };
    });
    for (const grupo of ['checklist', 'comercial'] as const) {
      try {
        const marcas = await leerMarcasChecklist(pool, grupo, keys);
        for (const [key, items] of Object.entries(marcas)) data[key] = { ...(data[key] || {}), ...items };
      } catch (err) {
        console.error(`/api/candelario/checks GET ${grupo} error:`, err);
      }
    }
    return NextResponse.json({ data });
  } catch (err: any) {
    console.error('/api/candelario/checks GET error:', err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const key = String(body?.key || '').trim().toUpperCase();
    const updates = body?.updates || {};
    if (!key) return NextResponse.json({ error: true, message: 'key requerida' }, { status: 400 });

    const pool = getDbPool();
    const clavesChecklist = Object.keys(updates).filter((k) => idItemDeClave(k, 'checklist') !== null);
    const clavesComercial = Object.keys(updates).filter((k) => idItemDeClave(k, 'comercial') !== null);
    const clavesItems = [...clavesChecklist, ...clavesComercial];
    const marcados = [
      ...(await marcarItemsChecklist(pool, 'checklist', key, clavesChecklist.filter((k) => updates[k] === true))),
      ...(await marcarItemsChecklist(pool, 'comercial', key, clavesComercial.filter((k) => updates[k] === true))),
    ];
    const desmarcados = await desmarcarItemsComercial(pool, key, clavesComercial.filter((k) => updates[k] === false));
    const datosItems = Object.fromEntries([
      ...marcados.map((c): [string, boolean] => [c, true]),
      ...desmarcados.map((c): [string, boolean] => [c, false]),
    ]);
    if (clavesItems.length > 0 && clavesItems.length === Object.keys(updates).length) {
      return NextResponse.json({ ok: true, data: datosItems });
    }

    await ensureTable();

    const cambios: [string, number][] = [
      ...COLUMNAS_SOLO_MARCAR.filter((c) => updates[c]).map((c): [string, number] => [c, 1]),
      ...COLUMNAS_MARCAR_O_QUITAR.filter((c) => typeof updates[c] === 'boolean').map(
        (c): [string, number] => [c, updates[c] ? 1 : 0]
      ),
    ];
    if (cambios.length === 0) {
      await pool.query(`INSERT IGNORE INTO candelario_checks (event_key) VALUES (?)`, [key]);
    } else {
      await pool.query(
        `INSERT INTO candelario_checks (event_key, ${cambios.map(([c]) => c).join(', ')})
         VALUES (?, ${cambios.map(() => '?').join(', ')})
         ON DUPLICATE KEY UPDATE ${cambios.map(([c]) => `${c} = VALUES(${c})`).join(', ')}`,
        [key, ...cambios.map(([, v]) => v)]
      );
    }

    const [rows] = await pool.query(`SELECT * FROM candelario_checks WHERE event_key = ?`, [key]);
    const fila = (rows as any[])[0] || {};
    const next = Object.fromEntries(COLUMNAS.map((c) => [c, Number(fila[c]) ? 1 : 0]));

    return NextResponse.json({ ok: true, data: { ...next, ...datosItems } });
  } catch (err: any) {
    if (err instanceof ErrorChecklist) {
      return NextResponse.json({ error: true, message: err.message }, { status: err.status });
    }
    console.error('/api/candelario/checks PUT error:', err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
