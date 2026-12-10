import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'Falta id de contacto' }, { status: 400 });
  }

  try {
    const pool = getDbPool();

    const [rows] = await pool.query(
      `SELECT *
       FROM app_fd_0_2_1_habilidades
       WHERE id = ?`,
      [id]
    );

    const result = Array.isArray(rows) ? rows : [];

    const normalized = result.map((r: any) => {
      const nombre = r.nombre || r.caracterizacion || r.descripcion || null;
      const nivel = r.nivel || r.proficiencia || null;
      const categoria = r.categoria || r.tipo || null;
      return {
        raw: r,
        nombre,
        nivel,
        categoria,
      };
    });

    return NextResponse.json({ caracterizacion: normalized });
  } catch (err: any) {
    console.error('Error consultando caracterizacion:', err);
    return NextResponse.json({ error: 'Error consultando caracterizacion', details: err?.message || String(err) }, { status: 500 });
  }
}
