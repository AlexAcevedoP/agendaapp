import { NextRequest, NextResponse } from 'next/server';
import {
  calcularDisponibilidad,
  contarUnidadesActivasPorTipo,
  obtenerReservasPorDias,
} from '@/lib/reservas-admin';
import { TIPOS_ACTIVO } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';
import type { DisponibilidadTipo } from '@/app/dashboard/modules/agendaLogistica/inventario/types/reservas';
import {
  MAX_DIAS_RESERVA,
  diaKeyDeFecha,
} from '@/app/dashboard/modules/agendaLogistica/inventario/utils/fechasReserva';

export const runtime = 'nodejs';

const FORMATO_DIA = /^\d{4}-\d{2}-\d{2}$/;
const DIAS_POR_DEFECTO = 14;

function diasConsecutivos(desde: string, total: number): string[] {
  const [anio, mes, dia] = desde.split('-').map((p) => parseInt(p, 10));
  const claves: string[] = [];
  for (let i = 0; i < total; i++) {
    claves.push(diaKeyDeFecha(new Date(anio, mes - 1, dia + i)));
  }
  return claves;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const desde = (searchParams.get('desde') || '').trim();

    if (!FORMATO_DIA.test(desde)) {
      return NextResponse.json(
        { error: 'El parámetro "desde" debe ser YYYY-MM-DD.' },
        { status: 400 }
      );
    }

    const solicitados = parseInt(searchParams.get('dias') || '', 10);
    const total = Number.isFinite(solicitados)
      ? Math.min(Math.max(solicitados, 1), MAX_DIAS_RESERVA)
      : DIAS_POR_DEFECTO;

    const diaKeys = diasConsecutivos(desde, total);
    if (diaKeys.length === 0 || diaKeys.some((d) => !FORMATO_DIA.test(d))) {
      return NextResponse.json({ error: 'El rango solicitado no es válido.' }, { status: 400 });
    }

    const [activasPorTipo, reservas] = await Promise.all([
      contarUnidadesActivasPorTipo(),
      obtenerReservasPorDias(diaKeys),
    ]);

    const dias = diaKeys.map((dia) => {
      const mapa = calcularDisponibilidad(activasPorTipo, reservas, [dia]);
      const tipos: DisponibilidadTipo[] = TIPOS_ACTIVO.map(
        (t) =>
          mapa.get(t) || {
            tipoActivo: t,
            activas: activasPorTipo[t] || 0,
            comprometidas: 0,
            tentativas: 0,
            disponibles: activasPorTipo[t] || 0,
          }
      );
      return { dia, tipos };
    });

    return NextResponse.json({ desde, diaKeys, dias });
  } catch (error: any) {
    console.error('[api/inventario/disponibilidad/rango] Error:', error);
    return NextResponse.json(
      { error: 'No se pudo calcular la disponibilidad del rango.' },
      { status: 500 }
    );
  }
}
