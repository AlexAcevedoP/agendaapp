import { NextRequest, NextResponse } from 'next/server';
import { errorAHttp } from '@/lib/inventario-grupos';
import { crearNovedadPublica, leerReportePublico, validarFotos, verificarLimite } from '@/lib/inventario-novedades';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MIN_MS_LLENADO = 2000;

export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'El reporte no llegó completo. Inténtalo de nuevo.' }, { status: 400 });
  }

  const t0 = Number(form.get('t0'));
  if (String(form.get('sitio') ?? '').trim() || (Number.isFinite(t0) && Date.now() - t0 < MIN_MS_LLENADO)) {
    return NextResponse.json({ radicado: 'NOV-RECIBIDO' });
  }

  try {
    const entrada = leerReportePublico(form);
    const fotos: Buffer[] = [];
    for (const v of form.getAll('fotos')) {
      if (typeof v === 'string') continue;
      fotos.push(Buffer.from(await v.arrayBuffer()));
    }
    validarFotos(fotos);

    const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || request.headers.get('x-real-ip') || 'desconocida';
    await verificarLimite(ip);

    const { radicado } = await crearNovedadPublica(entrada, fotos);
    return NextResponse.json({ radicado }, { status: 201 });
  } catch (error) {
    const { status, error: mensaje } = errorAHttp(error, 'api/reportar POST');
    return NextResponse.json({ error: mensaje }, { status });
  }
}
