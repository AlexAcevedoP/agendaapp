import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import {
  RESERVAS_COLLECTION,
  ReservaError,
  TIPOS_ACTIVO_VALIDOS,
  calcularDisponibilidad,
  contarUnidadesActivasPorTipo,
  docToReserva,
  obtenerReservasPorDias,
} from '@/lib/reservas-admin';
import { registrarEvento } from '@/lib/reservas-historial';
import {
  RESERVA_ESTADOS,
  esBloqueante,
  type ReservaEstado,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/reservas';
import { TIPO_ACTIVO_LABELS } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';
import type { TipoActivo } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';
import {
  construirDiaKeys,
  diaKeyDeFecha,
  formatearRangoDiaKeys,
  parseFechaEvento,
} from '@/app/dashboard/modules/agendaLogistica/inventario/utils/fechasReserva';

export const runtime = 'nodejs';

const DIAS_ATRAS_BUSQUEDA = 120;
const MAX_RESULTADOS_BUSQUEDA = 300;

function normalizarBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function buscarReservas(texto: string) {
  const coleccion = appagendaDb.collection(RESERVAS_COLLECTION);
  const buscado = normalizarBusqueda(texto);

  const numero = texto.match(/\d{3,}/)?.[0];
  const ids = numero
    ? Array.from(new Set([`COT-${numero}`, numero, texto.trim().toUpperCase()]))
    : [];

  const desde = diaKeyDeFecha(new Date(Date.now() - DIAS_ATRAS_BUSQUEDA * 24 * 60 * 60 * 1000));
  const [exactas, recientes] = await Promise.all([
    ids.length > 0 ? coleccion.where('cotizacionId', 'in', ids).get() : null,
    coleccion.where('diaKeyPrincipal', '>=', desde).get(),
  ]);

  const porId = new Map<string, ReturnType<typeof docToReserva>>();
  for (const doc of exactas?.docs || []) porId.set(doc.id, docToReserva(doc));
  for (const doc of recientes.docs) {
    if (porId.has(doc.id)) continue;
    const r = docToReserva(doc);
    const campos = [
      r.cotizacionId,
      r.clienteNombre || '',
      TIPO_ACTIVO_LABELS[r.tipoActivo as TipoActivo] || r.tipoActivo,
      ...r.unidadNombres,
    ];
    if (normalizarBusqueda(campos.join(' ')).includes(buscado)) porId.set(doc.id, r);
  }

  return Array.from(porId.values())
    .filter((r) => r.estado !== 'cancelada')
    .sort(
      (a, b) =>
        (b.diaKeyPrincipal || '').localeCompare(a.diaKeyPrincipal || '') ||
        a.cotizacionId.localeCompare(b.cotizacionId, 'es', { numeric: true }) ||
        String(a.tipoActivo).localeCompare(String(b.tipoActivo))
    )
    .slice(0, MAX_RESULTADOS_BUSQUEDA);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const cotizacionId = (searchParams.get('cotizacionId') || '').trim();
    const dia = (searchParams.get('dia') || '').trim();
    const dias = (searchParams.get('dias') || '').trim();
    const estado = (searchParams.get('estado') || '').trim();
    const desde = (searchParams.get('desde') || '').trim();
    const hasta = (searchParams.get('hasta') || '').trim();
    const buscar = (searchParams.get('buscar') || '').trim();

    if (buscar) {
      if (normalizarBusqueda(buscar).length < 2) {
        return NextResponse.json({ error: 'Escribe al menos 2 caracteres.' }, { status: 400 });
      }
      const reservas = await buscarReservas(buscar);
      return NextResponse.json({ reservas, count: reservas.length });
    }

    if (cotizacionId) {
      const snap = await appagendaDb
        .collection(RESERVAS_COLLECTION)
        .where('cotizacionId', '==', cotizacionId)
        .get();
      const reservas = snap.docs.map(docToReserva).sort((a, b) => a.tipoActivo.localeCompare(b.tipoActivo));
      return NextResponse.json({ reservas, count: reservas.length });
    }

    if (dia) {
      const reservas = await obtenerReservasPorDias([dia]);
      reservas.sort((a, b) => {
        if (a.cotizacionId !== b.cotizacionId) {
          return a.cotizacionId.localeCompare(b.cotizacionId, 'es', { numeric: true });
        }
        return String(a.tipoActivo).localeCompare(String(b.tipoActivo));
      });
      return NextResponse.json({ reservas, count: reservas.length });
    }

    if (dias) {
      const lista = Array.from(
        new Set(
          dias
            .split(',')
            .map((d) => d.trim())
            .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        )
      );
      if (lista.length === 0) {
        return NextResponse.json(
          { error: 'El parámetro `dias` debe traer fechas YYYY-MM-DD separadas por coma.' },
          { status: 400 }
        );
      }
      const reservas = await obtenerReservasPorDias(lista);
      reservas.sort((a, b) => {
        const fechaA = a.diaKeyPrincipal || '';
        const fechaB = b.diaKeyPrincipal || '';
        if (fechaA !== fechaB) return fechaA.localeCompare(fechaB);
        if (a.cotizacionId !== b.cotizacionId) {
          return a.cotizacionId.localeCompare(b.cotizacionId, 'es', { numeric: true });
        }
        return String(a.tipoActivo).localeCompare(String(b.tipoActivo));
      });
      return NextResponse.json({ reservas, count: reservas.length });
    }

    if (estado) {
      if (!RESERVA_ESTADOS.includes(estado as ReservaEstado)) {
        return NextResponse.json({ error: `Estado inválido: "${estado}".` }, { status: 400 });
      }
      const snap = await appagendaDb
        .collection(RESERVAS_COLLECTION)
        .where('estado', '==', estado)
        .get();
      const reservas = snap.docs
        .map(docToReserva)
        .sort((a, b) => (a.diaKeyPrincipal || '').localeCompare(b.diaKeyPrincipal || ''));
      return NextResponse.json({ reservas, count: reservas.length });
    }

    if (desde && hasta) {
      const snap = await appagendaDb
        .collection(RESERVAS_COLLECTION)
        .where('diaKeyPrincipal', '>=', desde)
        .where('diaKeyPrincipal', '<=', hasta)
        .get();
      const reservas = snap.docs.map(docToReserva);
      return NextResponse.json({ reservas, count: reservas.length });
    }

    return NextResponse.json(
      { error: 'Indica cotizacionId, dia, dias, estado, o el rango desde+hasta.' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('[api/inventario/reservas GET] Error:', error);
    return NextResponse.json({ error: 'No se pudieron consultar las reservas.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const cotizacionId = String(body.cotizacionId || '').trim();
    const tipoActivo = String(body.tipoActivo || '').trim();
    const cantidad = parseInt(String(body.cantidad), 10);
    const usuario = String(body.usuario || 'admin').trim();

    if (!cotizacionId) {
      return NextResponse.json({ error: 'Falta el id de la cotización.' }, { status: 400 });
    }
    if (!TIPOS_ACTIVO_VALIDOS.has(tipoActivo)) {
      return NextResponse.json({ error: `Tipo de equipo inválido: "${tipoActivo}".` }, { status: 400 });
    }
    if (!Number.isFinite(cantidad) || cantidad < 1) {
      return NextResponse.json({ error: 'La cantidad debe ser al menos 1.' }, { status: 400 });
    }

    const fechaEvento = parseFechaEvento(body.fechaPrimeraConvocatoria);
    const diaKeys = construirDiaKeys([body.fechaPrimeraConvocatoria, body.fechaSegundaConvocatoria]);
    if (!fechaEvento || diaKeys.length === 0) {
      return NextResponse.json(
        {
          error:
            'La cotización no tiene una fecha de primera convocatoria válida. Regístrala antes de reservar equipos.',
        },
        { status: 400 }
      );
    }

    const estado: ReservaEstado = body.estadoCotizacion === 'approved' ? 'confirmada' : 'tentativa';
    const etiquetaTipo = TIPO_ACTIVO_LABELS[tipoActivo as TipoActivo] || tipoActivo;

    const resultado = await appagendaDb.runTransaction(async (tx) => {
      const activasPorTipo = await contarUnidadesActivasPorTipo(tx);
      const reservas = await obtenerReservasPorDias(diaKeys, tx);

      const disponibilidad = calcularDisponibilidad(activasPorTipo, reservas, diaKeys).get(tipoActivo);
      const activas = activasPorTipo[tipoActivo] || 0;
      const comprometidas = disponibilidad?.comprometidas || 0;
      const disponibles = activas - comprometidas;

      if (activas === 0) {
        throw new ReservaError(`No hay unidades activas de "${etiquetaTipo}" en la bodega.`);
      }
      if (esBloqueante(estado) && cantidad > disponibles) {
        throw new ReservaError(
          `No alcanza: de "${etiquetaTipo}" quedan ${disponibles} disponible(s) para esa fecha ` +
            `(${activas} en bodega, ${comprometidas} ya comprometido(s)).`
        );
      }

      const ref = appagendaDb.collection(RESERVAS_COLLECTION).doc();
      const ahora = new Date();
      tx.set(ref, {
        cotizacionId,
        clienteNombre: body.clienteNombre ? String(body.clienteNombre) : null,
        tipoActivo,
        cantidad,
        unidadIds: [],
        unidadNombres: [],
        estado,
        origen: 'manual',
        fechaEvento,
        diaKeys,
        diaKeyPrincipal: diaKeyDeFecha(fechaEvento),
        notas: body.notas ? String(body.notas) : null,
        entregadaEn: null,
        entregadaPor: null,
        devueltaEn: null,
        devueltaPor: null,
        createdAt: ahora,
        createdBy: usuario,
        updatedAt: ahora,
        updatedBy: usuario,
      });

      registrarEvento(tx, {
        reservaId: ref.id,
        cotizacionId,
        clienteNombre: body.clienteNombre ? String(body.clienteNombre) : null,
        tipoActivo,
        cantidad,
        tipo: 'creada',
        resumen:
          `Se creó a mano la reserva de ${cantidad} × "${etiquetaTipo}" para ` +
          `${formatearRangoDiaKeys(diaKeys, diaKeyDeFecha(fechaEvento))}.`,
        fuente: 'manual',
        usuario,
        fecha: ahora,
        estadoNuevo: estado,
        cantidadNueva: cantidad,
        diaKeysNuevo: diaKeys,
      });

      return { id: ref.id, disponibles, activas, comprometidas };
    });

    const advertencia =
      !esBloqueante(estado) && cantidad > resultado.disponibles
        ? `Ojo: de "${etiquetaTipo}" solo quedan ${resultado.disponibles} disponible(s) para esa fecha. ` +
          `La reserva queda como tentativa, pero al aprobar la cotización habrá que resolver el cruce.`
        : null;

    const creado = await appagendaDb.collection(RESERVAS_COLLECTION).doc(resultado.id).get();

    return NextResponse.json({ reserva: docToReserva(creado), advertencia });
  } catch (error: any) {
    if (error instanceof ReservaError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[api/inventario/reservas POST] Error:', error);
    return NextResponse.json({ error: 'No se pudo crear la reserva.' }, { status: 500 });
  }
}
