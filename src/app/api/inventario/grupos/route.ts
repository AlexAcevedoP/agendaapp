import { NextRequest, NextResponse } from 'next/server';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { crearGrupo, errorAHttp, listarGrupos } from '@/lib/inventario-grupos';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    return NextResponse.json({ grupos: await listarGrupos() });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/grupos GET');
    return NextResponse.json({ error: mensaje }, { status });
  }
}

export async function POST(request: NextRequest) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  try {
    const body = await request.json().catch(() => null);
    const grupo = await crearGrupo(body?.nombre, auth.email);
    return NextResponse.json({ grupo }, { status: 201 });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/grupos POST');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
