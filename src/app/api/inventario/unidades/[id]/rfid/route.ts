import { NextRequest, NextResponse } from 'next/server';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { asignarRfidUnidad, quitarRfidUnidad } from '@/lib/inventario-fichas';
import { errorAHttp } from '@/lib/inventario-grupos';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request, 'agenda-logistica');
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const resultado = await asignarRfidUnidad(id, body?.rfid, auth.email);
    return NextResponse.json({ ok: true, ...resultado });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/unidades/[id]/rfid PATCH');
    return NextResponse.json({ error: mensaje }, { status });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request, 'agenda-logistica');
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const { id } = await params;
    const resultado = await quitarRfidUnidad(id, auth.email);
    return NextResponse.json({ ok: true, ...resultado });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/unidades/[id]/rfid DELETE');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
