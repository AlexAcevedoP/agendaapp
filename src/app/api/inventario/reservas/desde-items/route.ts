import { NextRequest, NextResponse } from 'next/server';
import { sincronizarReservasDesdeItems } from '@/lib/reservas-desde-items';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const cotizacionId = String(body.cotizacionId || '').trim();
    const usuario = String(body.usuario || 'sistema').trim();

    if (!cotizacionId) {
      return NextResponse.json({ error: 'Falta el id de la cotización.' }, { status: 400 });
    }

    const resultado = await sincronizarReservasDesdeItems(cotizacionId, usuario);
    return NextResponse.json(resultado);
  } catch (error: any) {
    console.error('[api/inventario/reservas/desde-items] Error:', error);
    return NextResponse.json(
      { error: 'No se pudo calcular el equipo requerido de la cotización.' },
      { status: 500 }
    );
  }
}
