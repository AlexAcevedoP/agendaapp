import { NextRequest, NextResponse } from 'next/server';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { errorAHttp } from '@/lib/inventario-grupos';
import { listarNovedades } from '@/lib/inventario-novedades';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const estado = new URL(request.url).searchParams.get('estado');
    if (estado !== null && estado !== 'por_resolver' && estado !== 'resuelto') {
      return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
    }
    return NextResponse.json({ novedades: await listarNovedades(estado ?? undefined) });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/novedades GET');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
