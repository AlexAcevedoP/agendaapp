import { NextRequest, NextResponse } from 'next/server';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { errorAHttp } from '@/lib/inventario-grupos';
import { actualizarNovedad } from '@/lib/inventario-novedades';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    return NextResponse.json({ novedad: await actualizarNovedad(id, body, auth.email) });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/novedades/[id] PATCH');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
