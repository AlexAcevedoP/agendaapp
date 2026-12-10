import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export const runtime = 'nodejs';

export interface InvoiceRef {
  numero: string;
  idAlegra: string | null;
  estado: string | null;
  anulado: boolean;
}

function normalizeCot(cot: string): string {
  const up = String(cot || '').trim().toUpperCase();
  if (!up) return '';
  return up.startsWith('COT-') ? up : `COT-${up}`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const cotizaciones = searchParams.get('cotizaciones');

    if (!cotizaciones) {
      return NextResponse.json(
        { error: 'Parámetro cotizaciones es requerido' },
        { status: 400 }
      );
    }

    const cotList = Array.from(
      new Set(cotizaciones.split(',').map(normalizeCot).filter(Boolean))
    );

    if (cotList.length === 0) {
      return NextResponse.json({ results: {}, success: true, total: 0 });
    }

    const pool = await getDbPool();

    const results: Record<string, InvoiceRef[]> = {};
    cotList.forEach((cot) => { results[cot] = []; });

    const CHUNK = 500;
    for (let i = 0; i < cotList.length; i += CHUNK) {
      const chunk = cotList.slice(i, i + CHUNK);
      const placeholders = chunk.map(() => '?').join(',');

      const [rows] = await pool.query(
        `SELECT
           c_id_cot,
           c_number_invoice,
           c_id_invoice,
           c_status,
           c_voided
         FROM app_fd_advance_invoice
         WHERE c_id_cot IN (${placeholders})
           AND c_number_invoice IS NOT NULL
           AND c_number_invoice <> ''
         ORDER BY dateCreated DESC`,
        chunk
      );

      const vistas = new Set<string>();

      for (const row of rows as any[]) {
        const key = normalizeCot(row.c_id_cot);
        const numero = String(row.c_number_invoice);
        const idAlegra = row.c_id_invoice ? String(row.c_id_invoice) : null;

        const dedupeKey = `${key}|${idAlegra || numero}`;
        if (vistas.has(dedupeKey)) continue;
        vistas.add(dedupeKey);

        if (!results[key]) results[key] = [];
        results[key].push({
          numero,
          idAlegra,
          estado: row.c_status ? String(row.c_status) : null,
          anulado: Number(row.c_voided) > 0,
        });
      }
    }

    return NextResponse.json({
      results,
      success: true,
      total: Object.keys(results).length,
    });

  } catch (error: any) {
    console.error('[API] Error al obtener facturas en lote:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor', message: 'No se pudieron obtener los números de factura' },
      { status: 500 }
    );
  }
}
