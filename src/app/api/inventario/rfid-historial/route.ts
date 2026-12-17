import { NextRequest, NextResponse } from 'next/server';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { listarHistorialRfid } from '@/lib/inventario-fichas';
import { errorAHttp } from '@/lib/inventario-grupos';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await autenticarPanel(request, 'agenda-logistica');
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const unidadId = request.nextUrl.searchParams.get('unidadId')?.trim() || null;
    return NextResponse.json({ cambios: await listarHistorialRfid(unidadId) });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/rfid-historial GET');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
