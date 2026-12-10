import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { HISTORIAL_COLLECTION, docToEvento } from '@/lib/reservas-historial';
import type { EventoReserva } from '@/app/dashboard/modules/agendaLogistica/inventario/types/historial';

export const runtime = 'nodejs';

const LIMITE_POR_DEFECTO = 200;
const LIMITE_MAXIMO = 1000;

function porFechaDesc(a: EventoReserva, b: EventoReserva): number {
  return (b.fecha || '').localeCompare(a.fecha || '');
}

function limiteDelDia(dia: string, finDelDia: boolean): Date | null {
  const m = dia.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [, a, mes, d] = m;
  return finDelDia
    ? new Date(Number(a), Number(mes) - 1, Number(d), 23, 59, 59, 999)
    : new Date(Number(a), Number(mes) - 1, Number(d), 0, 0, 0, 0);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const cotizacionId = (searchParams.get('cotizacionId') || '').trim();
    const reservaId = (searchParams.get('reservaId') || '').trim();
    const desde = (searchParams.get('desde') || '').trim();
    const hasta = (searchParams.get('hasta') || '').trim();

    const limitePedido = parseInt(searchParams.get('limit') || '', 10);
    const limite = Number.isFinite(limitePedido)
      ? Math.min(Math.max(limitePedido, 1), LIMITE_MAXIMO)
      : LIMITE_POR_DEFECTO;

    const coleccion = appagendaDb.collection(HISTORIAL_COLLECTION);

    if (reservaId || cotizacionId) {
      const campo = reservaId ? 'reservaId' : 'cotizacionId';
      const valor = reservaId || cotizacionId;
      const snap = await coleccion.where(campo, '==', valor).get();
      const eventos = snap.docs.map(docToEvento).sort(porFechaDesc);
      return NextResponse.json({
        eventos: eventos.slice(0, limite),
        count: eventos.length,
        truncado: eventos.length > limite,
      });
    }

    if (desde || hasta) {
      const inicio = desde ? limiteDelDia(desde, false) : null;
      const fin = hasta ? limiteDelDia(hasta, true) : null;
      if ((desde && !inicio) || (hasta && !fin)) {
        return NextResponse.json(
          { error: 'Las fechas deben venir como YYYY-MM-DD.' },
          { status: 400 }
        );
      }

      let query: FirebaseFirestore.Query = coleccion;
      if (inicio) query = query.where('fecha', '>=', inicio);
      if (fin) query = query.where('fecha', '<=', fin);

      const snap = await query.orderBy('fecha', 'desc').limit(limite + 1).get();
      const eventos = snap.docs.map(docToEvento);
      return NextResponse.json({
        eventos: eventos.slice(0, limite),
        count: Math.min(eventos.length, limite),
        truncado: eventos.length > limite,
      });
    }

    const snap = await coleccion.orderBy('fecha', 'desc').limit(limite + 1).get();
    const eventos = snap.docs.map(docToEvento);
    return NextResponse.json({
      eventos: eventos.slice(0, limite),
      count: Math.min(eventos.length, limite),
      truncado: eventos.length > limite,
    });
  } catch (error: any) {
    console.error('[api/inventario/reservas/historial GET] Error:', error);
    return NextResponse.json(
      { error: 'No se pudo consultar el historial de reservas.' },
      { status: 500 }
    );
  }
}
