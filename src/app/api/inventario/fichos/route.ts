import { NextRequest, NextResponse } from 'next/server';
import { fichosPorCotizacion } from '@/lib/fichos-admin';
import { normalizarCot } from '@/lib/rutas';

export const runtime = 'nodejs';

const MAX_COTIZACIONES = 200;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const ids = Array.from(
      new Set(
        (searchParams.get('cotizacionIds') || '')
          .split(',')
          .map((c) => normalizarCot(c))
          .filter((c): c is string => !!c)
      )
    );
    if (ids.length > MAX_COTIZACIONES) {
      return NextResponse.json(
        { error: `Se pueden consultar hasta ${MAX_COTIZACIONES} cotizaciones por vez.` },
        { status: 400 }
      );
    }

    const mapa = await fichosPorCotizacion(ids);
    return NextResponse.json({ fichos: Object.fromEntries(mapa) });
  } catch (error) {
    console.error('[api/inventario/fichos GET] Error:', error);
    return NextResponse.json({ error: 'No se pudieron cargar los fichos.' }, { status: 500 });
  }
}
