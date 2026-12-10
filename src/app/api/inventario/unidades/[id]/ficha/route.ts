import { NextRequest, NextResponse } from 'next/server';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { leerFichaYNovedades } from '@/lib/inventario-fichas';
import { errorAHttp } from '@/lib/inventario-grupos';

export const runtime = 'nodejs';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const { id } = await params;
    return NextResponse.json(await leerFichaYNovedades(id));
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/unidades/[id]/ficha GET');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
