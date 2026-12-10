import { NextRequest, NextResponse } from 'next/server';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { errorAHttp } from '@/lib/inventario-grupos';
import { sugerenciasFicha } from '@/lib/inventario-sugerencias';
import { TIPOS_ACTIVO, type TipoActivo } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const tipo = new URL(request.url).searchParams.get('tipo') as TipoActivo;
  if (!TIPOS_ACTIVO.includes(tipo)) {
    return NextResponse.json({ error: 'El tipo de activo no es válido.' }, { status: 400 });
  }
  try {
    return NextResponse.json(await sugerenciasFicha(tipo));
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/inventario/sugerencias-ficha GET');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
