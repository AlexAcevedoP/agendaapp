import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const cotRaw = (searchParams.get('cot') || searchParams.get('id') || '').trim();
    if (!cotRaw) return NextResponse.json({ ok: true, data: null });

    const cot = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;

    const pool = getDbPool();

    const [reqRows]: any = await pool.query(
      `SELECT 
         c_sonido_qnty    AS sonido_qnty,
         c_acta_qnty      AS acta_qnty,
         c_virtual_qnty   AS virtual_qnty,
         c_registro_qnty  AS registro_qnty,
         c_conductor_qnty AS conductor_qnty,
         c_conexion_qnty  AS conexion_qnty,
         c_soporte_qnty   AS soporte_qnty
       FROM app_fd_sol_cot_service
       WHERE UPPER(id) = ?
       LIMIT 1`,
      [cot]
    );
    const required = (Array.isArray(reqRows) && reqRows[0]) ? reqRows[0] : {};

    const [schRows]: any = await pool.query(
      `SELECT 
         UPPER(TRIM(c_funcion)) AS fn,
         COUNT(*) AS cnt
       FROM app_fd_temporal
       WHERE UPPER(c_cot_number) = ?
       GROUP BY UPPER(TRIM(c_funcion))`,
      [cot]
    );
    const scheduled: Record<string, number> = {};
    const norm = (s: string) =>
      String(s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{Diacritic}+/gu, '')
        .trim();
    const alias = (raw: string): string => {
      const k = norm(raw);
      if (!k) return '';
      if (k === 'acta' || k === 'actas') return 'actas';
      if (k === 'conexion' || k === 'conexon' || k === 'conexión') return 'conexion';
      if (k.includes('registro')) return 'registro';
      if (k.includes('sonido')) return 'sonido';
      if (k.includes('virtual')) return 'virtual';
      if (k.includes('soporte')) return 'soporte';
      if (k.includes('conductor')) return 'conductor';
      return k;
    };
    for (const r of (Array.isArray(schRows) ? schRows : [])) {
      const key = alias(String(r.fn || ''));
      if (!key) continue;
      scheduled[key] = (scheduled[key] || 0) + Number(r.cnt || 0);
    }

    const data = {
      required: {
        sonido: Number(required.sonido_qnty || 0),
        actas: Number(required.acta_qnty || 0),
        virtual: Number(required.virtual_qnty || 0),
        registro: Number(required.registro_qnty || 0),
        conductor: Number(required.conductor_qnty || 0),
        conexion: Number(required.conexion_qnty || 0),
        soporte: Number(required.soporte_qnty || 0),
      },
      scheduled: {
        sonido: scheduled['sonido'] || 0,
        registro: scheduled['registro'] || 0,
        virtual: scheduled['virtual'] || 0,
        soporte: scheduled['soporte'] || 0,
        actas: scheduled['actas'] || 0,
        conexion: scheduled['conexion'] || 0,
        conductor: scheduled['conductor'] || 0,
      }
    };

    return NextResponse.json({ ok: true, data });
  } catch (err: any) {
    console.error('/api/candelario/personal/summary GET error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
