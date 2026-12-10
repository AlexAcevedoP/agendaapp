import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import {
  RESERVAS_COLLECTION,
  ReservaError,
  UNIDADES_COLLECTION,
  calcularDisponibilidad,
  contarUnidadesActivasPorTipo,
  docToReserva,
  obtenerReservasPorDias,
  unidadesOcupadasEnDias,
} from '@/lib/reservas-admin';
import { diffUnidades, registrarEvento } from '@/lib/reservas-historial';
import {
  ADICIONALES_TULA,
  ADICIONAL_TULA_NOMBRES,
  ESTADOS_ADICIONALES_EDITABLES,
  MAX_ADICIONALES_TULA,
  RESERVA_ESTADOS,
  RESERVA_ESTADO_LABELS,
  esBloqueante,
  llevaAdicionales,
  textoAdicional,
  type AdicionalTula,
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

const TRANSICIONES: Record<ReservaEstado, ReservaEstado[]> = {
  tentativa: ['confirmada', 'cancelada'],
  confirmada: ['tentativa', 'entregada', 'cancelada'],
  entregada: ['devuelta', 'confirmada'],
  devuelta: [],
  cancelada: ['tentativa'],
};

function mismosDiaKeys(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const ordenA = [...a].sort();
  const ordenB = [...b].sort();
  return ordenA.every((dia, i) => dia === ordenB[i]);
}

function resumenDeEstado(
  antes: ReservaEstado,
  ahora: ReservaEstado,
  etiquetaTipo: string,
  cantidad: number,
  unidades: string[]
): string {
  const conQue =
    unidades.length > 0
      ? `con ${unidades.length} equipo(s): ${unidades.join(', ')}`
      : 'sin equipos asignados';

  switch (ahora) {
    case 'entregada':
      return `Salió de bodega ${cantidad} × "${etiquetaTipo}" ${conQue}.`;
    case 'devuelta':
      return `Volvió a bodega ${cantidad} × "${etiquetaTipo}" ${conQue}.`;
    case 'cancelada':
      return `Se canceló la reserva de ${cantidad} × "${etiquetaTipo}": el equipo queda libre.`;
    case 'confirmada':
      return antes === 'entregada'
        ? `Se deshizo la salida de "${etiquetaTipo}": la reserva volvió a Confirmada (se había marcado por error).`
        : `La reserva de ${cantidad} × "${etiquetaTipo}" quedó confirmada: el equipo bloquea esa fecha.`;
    case 'tentativa':
      return antes === 'cancelada'
        ? `Se reactivó la reserva de ${cantidad} × "${etiquetaTipo}" como tentativa.`
        : `La reserva de "${etiquetaTipo}" volvió a tentativa: deja de bloquear equipo.`;
    default:
      return `Pasó de "${RESERVA_ESTADO_LABELS[antes]}" a "${RESERVA_ESTADO_LABELS[ahora]}".`;
  }
}

function resumenDeAdicionales(
  antes: Record<AdicionalTula, number>,
  pedidos: Partial<Record<AdicionalTula, number>>
): string {
  return ADICIONALES_TULA.flatMap((clave) => {
    const anterior = antes[clave];
    const nuevo = pedidos[clave];
    if (nuevo === undefined || nuevo === anterior) return [];
    const { plural, titulo } = ADICIONAL_TULA_NOMBRES[clave];
    if (anterior === 0) return [`Con la tula ${nuevo === 1 ? 'va' : 'van'} ${textoAdicional(clave, nuevo)}.`];
    if (nuevo === 0) return [`Ya no van ${plural} con la tula (${anterior === 1 ? 'era' : 'eran'} ${anterior}).`];
    return [`${titulo} con la tula: pasaron de ${anterior} a ${nuevo}.`];
  }).join(' ');
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const usuario = String(body.usuario || 'admin').trim();

    const nuevoEstado: ReservaEstado | null =
      body.estado !== undefined ? (String(body.estado) as ReservaEstado) : null;
    if (nuevoEstado && !RESERVA_ESTADOS.includes(nuevoEstado)) {
      return NextResponse.json({ error: `Estado inválido: "${body.estado}".` }, { status: 400 });
    }

    const nuevaCantidad =
      body.cantidad !== undefined ? parseInt(String(body.cantidad), 10) : null;
    if (nuevaCantidad !== null && (!Number.isFinite(nuevaCantidad) || nuevaCantidad < 1)) {
      return NextResponse.json({ error: 'La cantidad debe ser al menos 1.' }, { status: 400 });
    }

    if (body.cantidadLogistica !== undefined) {
      return NextResponse.json(
        {
          error:
            'Ya no se mandan tulas de más: la tula sale con lo que piden los ítems, y lo adicional ' +
            'se anota en su fila como extensiones o cables.',
        },
        { status: 400 }
      );
    }

    const adicionalesPedidos: Partial<Record<AdicionalTula, number>> = {};
    for (const clave of ADICIONALES_TULA) {
      if (body[clave] === undefined) continue;
      const { plural } = ADICIONAL_TULA_NOMBRES[clave];
      const texto = String(body[clave] ?? '').trim();
      const cantidad = /^\d+$/.test(texto) ? parseInt(texto, 10) : NaN;
      if (!Number.isFinite(cantidad)) {
        return NextResponse.json(
          { error: `La cantidad de ${plural} debe ser un número entero, 0 o más.` },
          { status: 400 }
        );
      }
      if (cantidad > MAX_ADICIONALES_TULA) {
        return NextResponse.json(
          { error: `No se pueden mandar más de ${MAX_ADICIONALES_TULA} ${plural} con la tula.` },
          { status: 400 }
        );
      }
      adicionalesPedidos[clave] = cantidad;
    }
    const tocaAdicionales = Object.keys(adicionalesPedidos).length > 0;

    const nuevasUnidades: string[] | null = Array.isArray(body.unidadIds)
      ? Array.from(new Set(body.unidadIds.map((u: any) => String(u))))
      : null;

    const reAncla =
      body.fechaPrimeraConvocatoria !== undefined || body.fechaSegundaConvocatoria !== undefined;

    await appagendaDb.runTransaction(async (tx) => {
      const ref = appagendaDb.collection(RESERVAS_COLLECTION).doc(id);

      const snap = await tx.get(ref);
      if (!snap.exists) throw new ReservaError('La reserva ya no existe.', 404);
      const actual = docToReserva(snap);

      const etiquetaTipo = TIPO_ACTIVO_LABELS[actual.tipoActivo as TipoActivo] || actual.tipoActivo;

      let diaKeys = actual.diaKeys;
      let fechaEvento: Date | null = actual.fechaEvento ? new Date(actual.fechaEvento) : null;
      if (reAncla) {
        const parseada = parseFechaEvento(body.fechaPrimeraConvocatoria);
        const nuevos = construirDiaKeys([
          body.fechaPrimeraConvocatoria,
          body.fechaSegundaConvocatoria,
        ]);
        if (!parseada || nuevos.length === 0) {
          throw new ReservaError(
            'La fecha de primera convocatoria no es válida, no se puede mover la reserva.',
            400
          );
        }
        fechaEvento = parseada;
        diaKeys = nuevos;
      }

      const estadoFinal = nuevoEstado || actual.estado;
      const cantidadFinal = nuevaCantidad ?? actual.cantidad;
      const unidadesFinal = nuevasUnidades ?? actual.unidadIds;

      if (tocaAdicionales) {
        if (!llevaAdicionales(actual)) {
          throw new ReservaError(
            `Las extensiones y los cables van en la fila de la tula: "${etiquetaTipo}" no los lleva.`,
            400
          );
        }
        if (!ESTADOS_ADICIONALES_EDITABLES.includes(estadoFinal)) {
          throw new ReservaError(
            `La reserva está "${RESERVA_ESTADO_LABELS[estadoFinal]}": ya no se puede cambiar lo que va con la tula.`
          );
        }
      }

      const empiezaABloquear = esBloqueante(estadoFinal) && !esBloqueante(actual.estado);
      const pideMas = cantidadFinal > actual.cantidad;
      const necesitaValidarCupo =
        esBloqueante(estadoFinal) && (empiezaABloquear || pideMas || reAncla);

      const necesitaValidarUnidades = nuevasUnidades !== null && nuevasUnidades.length > 0;

      const activasPorTipo =
        necesitaValidarCupo || necesitaValidarUnidades ? await contarUnidadesActivasPorTipo(tx) : {};
      const reservasDelDia =
        necesitaValidarCupo || necesitaValidarUnidades ? await obtenerReservasPorDias(diaKeys, tx) : [];

      const docsUnidades = necesitaValidarUnidades
        ? await tx.getAll(
            ...nuevasUnidades!.map((unidadId) =>
              appagendaDb.collection(UNIDADES_COLLECTION).doc(unidadId)
            )
          )
        : [];

      if (nuevoEstado && nuevoEstado !== actual.estado) {
        const permitidas = TRANSICIONES[actual.estado] || [];
        if (!permitidas.includes(nuevoEstado)) {
          throw new ReservaError(
            `No se puede pasar de "${RESERVA_ESTADO_LABELS[actual.estado]}" a ` +
              `"${RESERVA_ESTADO_LABELS[nuevoEstado]}".`
          );
        }
      }

      if (cantidadFinal < unidadesFinal.length) {
        throw new ReservaError(
          `Ya hay ${unidadesFinal.length} equipo(s) asignado(s): quita asignaciones antes de bajar ` +
            `la cantidad a ${cantidadFinal}.`
        );
      }

      if (necesitaValidarCupo) {
        const disponibilidad = calcularDisponibilidad(
          activasPorTipo,
          reservasDelDia,
          diaKeys,
          id
        ).get(actual.tipoActivo);
        const activas = activasPorTipo[actual.tipoActivo] || 0;
        const comprometidas = disponibilidad?.comprometidas || 0;
        const disponibles = activas - comprometidas;
        if (cantidadFinal > disponibles) {
          throw new ReservaError(
            `No alcanza: de "${etiquetaTipo}" quedan ${disponibles} disponible(s) para esa fecha ` +
              `(${activas} en bodega, ${comprometidas} ya comprometido(s) por otras cotizaciones).`
          );
        }
      }

      const nombresUnidades: string[] = [];
      if (necesitaValidarUnidades) {
        if (!esBloqueante(estadoFinal)) {
          throw new ReservaError(
            'Solo se pueden asignar equipos a reservas confirmadas. Aprueba la cotización primero.'
          );
        }
        if (nuevasUnidades!.length > cantidadFinal) {
          throw new ReservaError(
            `La reserva pide ${cantidadFinal} equipo(s) y estás asignando ${nuevasUnidades!.length}.`
          );
        }

        const ocupadas = unidadesOcupadasEnDias(reservasDelDia, diaKeys, id);

        for (const docUnidad of docsUnidades) {
          if (!docUnidad.exists) {
            throw new ReservaError('Una de las unidades seleccionadas ya no existe.');
          }
          const unidad = docUnidad.data() || {};
          const nombre = unidad.nombre || docUnidad.id;

          if (unidad.tipoActivo !== actual.tipoActivo) {
            throw new ReservaError(
              `"${nombre}" no es del tipo "${etiquetaTipo}", no se puede asignar a esta reserva.`
            );
          }
          if (unidad.estado !== 'activo') {
            throw new ReservaError(`"${nombre}" no está activa en bodega (estado: ${unidad.estado}).`);
          }
          const choque = ocupadas.get(docUnidad.id);
          if (choque) {
            throw new ReservaError(
              `"${nombre}" ya está asignada a la cotización ${choque.cotizacionId} para esa fecha.`
            );
          }
          nombresUnidades.push(nombre);
        }
      }

      const ahora = new Date();
      const cambios: Record<string, any> = { updatedAt: ahora, updatedBy: usuario };

      if (nuevoEstado) {
        cambios.estado = nuevoEstado;
        if (nuevoEstado === 'entregada') {
          cambios.entregadaEn = ahora;
          cambios.entregadaPor = usuario;
        }
        if (nuevoEstado === 'devuelta') {
          cambios.devueltaEn = ahora;
          cambios.devueltaPor = usuario;
        }
        if (nuevoEstado === 'confirmada' && actual.estado === 'entregada') {
          cambios.entregadaEn = null;
          cambios.entregadaPor = null;
        }
      }
      if (cantidadFinal !== actual.cantidad) cambios.cantidad = cantidadFinal;
      for (const clave of ADICIONALES_TULA) {
        const pedido = adicionalesPedidos[clave];
        if (pedido !== undefined && pedido !== actual[clave]) cambios[clave] = pedido;
      }
      if (nuevasUnidades !== null) {
        cambios.unidadIds = nuevasUnidades;
        cambios.unidadNombres = nuevasUnidades.length > 0 ? nombresUnidades : [];
      }
      if (body.notas !== undefined) cambios.notas = body.notas ? String(body.notas) : null;
      if (reAncla && fechaEvento) {
        cambios.fechaEvento = fechaEvento;
        cambios.diaKeys = diaKeys;
        cambios.diaKeyPrincipal = diaKeyDeFecha(fechaEvento);
      }

      tx.update(ref, cambios);

      const nombresFinales =
        nuevasUnidades !== null
          ? nuevasUnidades.length > 0
            ? nombresUnidades
            : []
          : actual.unidadNombres;
      const comun = {
        reservaId: id,
        cotizacionId: actual.cotizacionId,
        clienteNombre: actual.clienteNombre,
        tipoActivo: actual.tipoActivo,
        cantidad: cantidadFinal,
        fuente: 'bodega' as const,
        usuario,
        fecha: ahora,
        unidadNombres: nombresFinales,
      };

      if (nuevasUnidades !== null) {
        const { agregadas, quitadas } = diffUnidades(
          { ids: actual.unidadIds, nombres: actual.unidadNombres },
          { ids: nuevasUnidades, nombres: nombresFinales }
        );
        if (agregadas.length > 0 || quitadas.length > 0) {
          const partes: string[] = [];
          if (agregadas.length > 0) partes.push(`Se asignó ${agregadas.join(', ')}`);
          if (quitadas.length > 0) {
            partes.push(`${agregadas.length > 0 ? 'se liberó' : 'Se liberó'} ${quitadas.join(', ')}`);
          }
          registrarEvento(tx, {
            ...comun,
            tipo: 'equipos',
            resumen:
              `${partes.join(' y ')}. Quedan ${nombresFinales.length} de ${cantidadFinal} ` +
              `equipo(s) asignados a "${etiquetaTipo}".`,
            unidadesAgregadas: agregadas,
            unidadesQuitadas: quitadas,
            unidadIds: Array.from(new Set([...actual.unidadIds, ...nuevasUnidades])),
          });
        }
      }

      if (cantidadFinal !== actual.cantidad) {
        registrarEvento(tx, {
          ...comun,
          tipo: 'cantidad',
          resumen: `La cantidad de "${etiquetaTipo}" pasó de ${actual.cantidad} a ${cantidadFinal}.`,
          cantidadAnterior: actual.cantidad,
          cantidadNueva: cantidadFinal,
        });
      }

      const resumenAdicionales = resumenDeAdicionales(actual, adicionalesPedidos);
      if (resumenAdicionales) {
        registrarEvento(tx, {
          ...comun,
          tipo: 'adicionales',
          resumen: resumenAdicionales,
        });
      }

      if (reAncla && fechaEvento && !mismosDiaKeys(actual.diaKeys, diaKeys)) {
        registrarEvento(tx, {
          ...comun,
          tipo: 'fechas',
          resumen:
            `El evento se movió: la reserva pasó de ${formatearRangoDiaKeys(
              actual.diaKeys,
              actual.diaKeyPrincipal
            )} a ${formatearRangoDiaKeys(diaKeys, diaKeyDeFecha(fechaEvento))}.`,
          diaKeysAnterior: actual.diaKeys,
          diaKeysNuevo: diaKeys,
        });
      }

      if (body.notas !== undefined && (body.notas ? String(body.notas) : null) !== actual.notas) {
        registrarEvento(tx, {
          ...comun,
          tipo: 'notas',
          resumen: body.notas
            ? `Nota: "${String(body.notas)}".`
            : 'Se quitó la nota de la reserva.',
        });
      }

      if (nuevoEstado && nuevoEstado !== actual.estado) {
        registrarEvento(tx, {
          ...comun,
          tipo: 'estado',
          resumen: resumenDeEstado(
            actual.estado,
            nuevoEstado,
            etiquetaTipo,
            cantidadFinal,
            nombresFinales
          ),
          estadoAnterior: actual.estado,
          estadoNuevo: nuevoEstado,
          unidadIds: unidadesFinal,
        });
      }
    });

    const actualizado = await appagendaDb.collection(RESERVAS_COLLECTION).doc(id).get();
    return NextResponse.json({ reserva: docToReserva(actualizado) });
  } catch (error: any) {
    if (error instanceof ReservaError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[api/inventario/reservas/[id] PATCH] Error:', error);
    return NextResponse.json({ error: 'No se pudo actualizar la reserva.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const usuario = (searchParams.get('usuario') || 'admin').trim();
    const ref = appagendaDb.collection(RESERVAS_COLLECTION).doc(id);
    const snap = await ref.get();

    if (!snap.exists) {
      return NextResponse.json({ error: 'La reserva ya no existe.' }, { status: 404 });
    }

    const reserva = docToReserva(snap);
    if (reserva.estado !== 'tentativa' && reserva.estado !== 'cancelada') {
      return NextResponse.json(
        {
          error:
            `Esta reserva está "${RESERVA_ESTADO_LABELS[reserva.estado]}" y es historial de bodega. ` +
            `Cancélala en lugar de borrarla.`,
        },
        { status: 409 }
      );
    }

    const batch = appagendaDb.batch();
    batch.delete(ref);
    registrarEvento(batch, {
      reservaId: id,
      cotizacionId: reserva.cotizacionId,
      clienteNombre: reserva.clienteNombre,
      tipoActivo: reserva.tipoActivo,
      cantidad: reserva.cantidad,
      tipo: 'eliminada',
      resumen:
        `Se eliminó la reserva de ${reserva.cantidad} × ` +
        `"${TIPO_ACTIVO_LABELS[reserva.tipoActivo as TipoActivo] || reserva.tipoActivo}" ` +
        `(estaba en "${RESERVA_ESTADO_LABELS[reserva.estado]}").`,
      fuente: 'bodega',
      usuario,
      estadoAnterior: reserva.estado,
      unidadNombres: reserva.unidadNombres,
      unidadIds: reserva.unidadIds,
      diaKeysAnterior: reserva.diaKeys,
    });
    await batch.commit();

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[api/inventario/reservas/[id] DELETE] Error:', error);
    return NextResponse.json({ error: 'No se pudo eliminar la reserva.' }, { status: 500 });
  }
}
