import { NextRequest, NextResponse } from 'next/server';
import { equipoPublico } from '@/lib/inventario-novedades';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const equipo = await equipoPublico({ equipo: searchParams.get('equipo'), rfid: searchParams.get('rfid') });
    if (!equipo) return NextResponse.json({ error: 'No encontramos el equipo de este código.' }, { status: 404 });
    return NextResponse.json({ equipo });
  } catch (error) {
    console.error('[api/reportar/equipo]', error);
    return NextResponse.json({ error: 'No se pudo consultar el equipo. Inténtalo de nuevo.' }, { status: 500 });
  }
}
