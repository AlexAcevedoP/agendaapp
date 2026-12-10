import { NextRequest, NextResponse } from 'next/server';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { actualizarGrupo, eliminarGrupo, errorAHttp } from '@/lib/inventario-grupos';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const grupo = await actualizarGrupo(id, {
      nombre: body?.nombre,
      agregar: body?.agregar,
      quitar: body?.quitar,
    });
    return NextResponse.json({ grupo });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/grupos/[id] PATCH');
    return NextResponse.json({ error: mensaje }, { status });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const { id } = await params;
    await eliminarGrupo(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/grupos/[id] DELETE');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
