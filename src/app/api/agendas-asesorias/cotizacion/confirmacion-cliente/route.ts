import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { confirmarCliente, deshacerConfirmacionCliente } from '@/lib/confirmacion-cliente';

export const runtime = 'nodejs';

async function preparar(request: NextRequest) {
  const auth = await autenticarPanel(request, 'agendas-asesorias');
  if (esErrorPanel(auth)) {
    return { respuesta: NextResponse.json({ success: false, message: auth.error }, { status: auth.status }) };
  }
  const cuerpo = await request.json().catch(() => null);
  const crudo = String(cuerpo?.cotizacion ?? '').trim().toUpperCase();
  if (!crudo || crudo.length > 60) {
    return { respuesta: NextResponse.json({ success: false, message: 'El número de cotización es requerido' }, { status: 400 }) };
  }
  const pool = getDbPool();
  const [filas]: any = await pool.execute(
    'SELECT c_id_cot FROM app_fd_sol_cot WHERE c_id_cot = ?',
    [crudo.startsWith('COT-') ? crudo : `COT-${crudo}`]
  );
  if (!Array.isArray(filas) || filas.length === 0) {
    return { respuesta: NextResponse.json({ success: false, message: 'Cotización no encontrada' }, { status: 404 }) };
  }
  return { pool, cotizacion: String(filas[0].c_id_cot), nombre: auth.nombre || auth.email, email: auth.email };
}

export async function POST(request: NextRequest) {
  try {
    const listo = await preparar(request);
    if ('respuesta' in listo) return listo.respuesta;
    const { creada, confirmacion } = await confirmarCliente(listo.pool, listo.cotizacion, listo.nombre, listo.email);
    if (!creada) {
      return NextResponse.json(
        { success: false, message: `La cotización ya fue confirmada al cliente por ${confirmacion?.por || 'otra persona'}`, data: confirmacion },
        { status: 409 }
      );
    }
    return NextResponse.json({ success: true, data: confirmacion });
  } catch (error) {
    console.error('Error al confirmar al cliente:', error);
    return NextResponse.json({ success: false, message: 'Error interno del servidor al confirmar al cliente' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const listo = await preparar(request);
    if ('respuesta' in listo) return listo.respuesta;
    const deshecha = await deshacerConfirmacionCliente(listo.pool, listo.cotizacion, listo.nombre, listo.email);
    if (!deshecha) {
      return NextResponse.json({ success: false, message: 'La cotización no está confirmada al cliente' }, { status: 409 });
    }
    return NextResponse.json({ success: true, data: { por: listo.nombre } });
  } catch (error) {
    console.error('Error al deshacer la confirmación al cliente:', error);
    return NextResponse.json({ success: false, message: 'Error interno del servidor al deshacer la confirmación al cliente' }, { status: 500 });
  }
}
