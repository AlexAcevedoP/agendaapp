import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { guardarFichos } from '@/lib/fichos-admin';
import { normalizarCot } from '@/lib/rutas';
import { MAX_FICHOS } from '@/app/dashboard/modules/agendaLogistica/inventario/types/fichos';

export const runtime = 'nodejs';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ cotizacionId: string }> }
) {
  try {
    const { cotizacionId: crudo } = await params;
    const cotizacionId = normalizarCot(decodeURIComponent(crudo));
    if (!cotizacionId) {
      return NextResponse.json({ error: 'Falta el código de la cotización.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const texto = String(body.cantidad ?? '').trim();
    const cantidad = /^\d+$/.test(texto) ? parseInt(texto, 10) : NaN;
    if (!Number.isFinite(cantidad)) {
      return NextResponse.json(
        { error: 'La cantidad de fichos debe ser un número entero, 0 o más.' },
        { status: 400 }
      );
    }
    if (cantidad > MAX_FICHOS) {
      return NextResponse.json(
        { error: `No se pueden registrar más de ${MAX_FICHOS} fichos por cotización.` },
        { status: 400 }
      );
    }

    const pool = getDbPool();
    const [cotRows]: any = await pool.query(
      `SELECT c.c_id_cot, cl.c_nombre_ph_empresa AS cliente
         FROM app_fd_sol_cot c
         LEFT JOIN app_fd_sol_cot_client cl ON cl.id = c.c_id_cot
        WHERE c.c_id_cot = ?
        LIMIT 1`,
      [cotizacionId]
    );
    if (!cotRows || cotRows.length === 0) {
      return NextResponse.json(
        { error: `No existe la cotización ${cotizacionId}.` },
        { status: 404 }
      );
    }

    const fichos = await guardarFichos({
      cotizacionId,
      cantidad,
      clienteNombre: cotRows[0].cliente ?? null,
      usuario: String(body.usuario || 'admin').trim(),
      fuente: 'bodega',
    });
    return NextResponse.json({ fichos });
  } catch (error) {
    console.error('[api/inventario/fichos PUT] Error:', error);
    return NextResponse.json({ error: 'No se pudieron guardar los fichos.' }, { status: 500 });
  }
}
