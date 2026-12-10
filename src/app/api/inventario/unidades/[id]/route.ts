import { NextRequest, NextResponse } from 'next/server';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { actualizarUnidadConFicha, leerCamposFicha, leerEntradaUnidad } from '@/lib/inventario-fichas';
import { errorAHttp } from '@/lib/inventario-grupos';

export const runtime = 'nodejs';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const unidad = leerEntradaUnidad(body?.unidad);
    const campos = leerCamposFicha(unidad.tipoActivo, body?.campos);
    await actualizarUnidadConFicha(id, unidad, campos, auth.email);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/unidades/[id] PUT');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
