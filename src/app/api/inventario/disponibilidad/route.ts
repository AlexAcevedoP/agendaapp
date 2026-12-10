import { NextRequest, NextResponse } from 'next/server';
import {
  TIPOS_ACTIVO_VALIDOS,
  UNIDADES_COLLECTION,
  calcularDisponibilidad,
  contarUnidadesActivasPorTipo,
  obtenerReservasPorDias,
  unidadesOcupadasEnDias,
} from '@/lib/reservas-admin';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { TIPOS_ACTIVO } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';
import type { DisponibilidadTipo } from '@/app/dashboard/modules/agendaLogistica/inventario/types/reservas';
import {
  MAX_DIAS_RESERVA,
  construirDiaKeys,
} from '@/app/dashboard/modules/agendaLogistica/inventario/utils/fechasReserva';

export const runtime = 'nodejs';

const FORMATO_DIA = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const dia = (searchParams.get('dia') || '').trim();
    const dias = (searchParams.get('dias') || '').trim();
    const tipo = (searchParams.get('tipo') || '').trim();
    const conUnidades = searchParams.get('conUnidades') === '1';

    let diaKeys: string[] = [];
    if (dias) {
      const lista = Array.from(new Set(dias.split(',').map((d) => d.trim()).filter(Boolean)));
      if (lista.length === 0 || !lista.every((d) => FORMATO_DIA.test(d))) {
        return NextResponse.json(
          { error: 'El parámetro "dias" debe ser una lista de YYYY-MM-DD separados por coma.' },
          { status: 400 }
        );
      }
      if (lista.length > MAX_DIAS_RESERVA) {
        return NextResponse.json(
          { error: `No se pueden consultar más de ${MAX_DIAS_RESERVA} días a la vez.` },
          { status: 400 }
        );
      }
      diaKeys = lista.sort();
    } else if (dia) {
      if (!FORMATO_DIA.test(dia)) {
        return NextResponse.json({ error: 'El parámetro "dia" debe ser YYYY-MM-DD.' }, { status: 400 });
      }
      diaKeys = [dia];
    } else {
      diaKeys = construirDiaKeys([
        searchParams.get('fechaPrimeraConvocatoria'),
        searchParams.get('fechaSegundaConvocatoria'),
      ]);
    }

    if (diaKeys.length === 0) {
      return NextResponse.json(
        { error: 'Indica "dia" o una fecha de primera convocatoria válida.' },
        { status: 400 }
      );
    }

    if (tipo && !TIPOS_ACTIVO_VALIDOS.has(tipo)) {
      return NextResponse.json({ error: `Tipo de equipo inválido: "${tipo}".` }, { status: 400 });
    }

    const [activasPorTipo, reservas] = await Promise.all([
      contarUnidadesActivasPorTipo(),
      obtenerReservasPorDias(diaKeys),
    ]);

    const mapa = calcularDisponibilidad(activasPorTipo, reservas, diaKeys);

    const tipos: DisponibilidadTipo[] = TIPOS_ACTIVO.map(
      (t) =>
        mapa.get(t) || {
          tipoActivo: t,
          activas: activasPorTipo[t] || 0,
          comprometidas: 0,
          tentativas: 0,
          disponibles: activasPorTipo[t] || 0,
        }
    ).filter((d) => (tipo ? d.tipoActivo === tipo : true));

    const respuesta: Record<string, any> = { diaKeys, tipos };

    if (conUnidades && tipo) {
      const excluirReserva = (searchParams.get('excluirReserva') || '').trim() || undefined;
      const ocupadas = unidadesOcupadasEnDias(reservas, diaKeys, excluirReserva);
      const snap = await appagendaDb
        .collection(UNIDADES_COLLECTION)
        .where('estado', '==', 'activo')
        .where('tipoActivo', '==', tipo)
        .get();

      respuesta.unidadesLibres = snap.docs
        .filter((doc) => !ocupadas.has(doc.id))
        .map((doc) => {
          const data = doc.data();
          return {
            id: doc.id,
            nombre: data.nombre || doc.id,
            numero: typeof data.numero === 'number' ? data.numero : null,
            rfid: data.rfid ?? null,
            grupo: data.grupo ?? null,
          };
        })
        .sort((a, b) => {
          const na = a.numero ?? Number.MAX_SAFE_INTEGER;
          const nb = b.numero ?? Number.MAX_SAFE_INTEGER;
          if (na !== nb) return na - nb;
          return a.nombre.localeCompare(b.nombre, 'es');
        });
    }

    return NextResponse.json(respuesta);
  } catch (error: any) {
    console.error('[api/inventario/disponibilidad] Error:', error);
    return NextResponse.json({ error: 'No se pudo calcular la disponibilidad.' }, { status: 500 });
  }
}
