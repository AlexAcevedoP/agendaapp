import { getDbPool } from '@/lib/db';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import {
  RESERVAS_COLLECTION,
  calcularDisponibilidad,
  contarUnidadesActivasPorTipo,
  docToReserva,
  obtenerReservasPorDias,
} from '@/lib/reservas-admin';
import { registrarEvento } from '@/lib/reservas-historial';
import {
  calcularEquiposDeItems,
  servicioDeItem,
  type EquipoRequerido,
  type ItemCotizacion,
  type LineaEquipoItem,
} from '@/lib/equipos-por-item';
import { calcularCobertura } from '@/lib/cobertura-equipos';
import type {
  AvisoReserva,
  CoberturaTipo,
  DisponibilidadTipo,
  ReservaEquipo,
  ReservaEstado,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/reservas';
import {
  TIPO_ACTIVO_LABELS,
  TIPOS_ACTIVO,
  type TipoActivo,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';
import {
  construirDiaKeys,
  diaKeyDeFecha,
  diaKeyHoy,
  formatearDiaKey,
  formatearRangoDiaKeys,
  parseFechaEvento,
  ultimoDiaKey,
} from '@/app/dashboard/modules/agendaLogistica/inventario/utils/fechasReserva';

export type MotivoSinSincronizar = 'sin-fecha' | 'no-aprobada' | 'evento-pasado';

export interface ResultadoReservasDesdeItems {
  cotizacionId: string;
  equipos: EquipoRequerido[];
  lineas: LineaEquipoItem[];
  reservas: ReservaEquipo[];
  disponibilidad: DisponibilidadTipo[];
  cobertura: CoberturaTipo[];
  diaKeys: string[];
  estadoCotizacion: string | null;
  sincronizado: boolean;
  motivo: MotivoSinSincronizar | null;
  cambios: string[];
  avisos: AvisoReserva[];
}

const ESTADOS_ABIERTOS: ReservaEstado[] = ['tentativa', 'confirmada'];
const ESTADOS_MOVIDOS: ReservaEstado[] = ['entregada', 'devuelta'];

interface DatosCotizacion {
  items: ItemCotizacion[];
  fechaPrimeraConvocatoria: string | null;
  fechaSegundaConvocatoria: string | null;
  clienteNombre: string | null;
  estadoCotizacion: string | null;
}

async function leerCotizacion(cotizacionId: string): Promise<DatosCotizacion> {
  const pool = getDbPool();

  const [itemsRes, servicioRes, clienteRes, cotRes] = await Promise.all([
    pool.query(
      `SELECT id, c_nombre_dp, c_name, c_descripcion, c_cantidad
         FROM app_fd_plantilla_cotizacion
        WHERE c_fk = ?`,
      [cotizacionId]
    ),
    pool.query(
      `SELECT c_fecha_primera_convocatoria, c_fecha_segunda_convocatoria
         FROM app_fd_sol_cot_service
        WHERE id = ?`,
      [cotizacionId]
    ),
    pool.query(
      `SELECT c_nombre_ph_empresa
         FROM app_fd_sol_cot_client
        WHERE id = ?`,
      [cotizacionId]
    ),
    pool.query(
      `SELECT c_cot_status
         FROM app_fd_sol_cot
        WHERE c_id_cot = ?`,
      [cotizacionId]
    ),
  ]);

  const items = (itemsRes[0] as any[]) || [];
  const servicio = ((servicioRes[0] as any[]) || [])[0] || null;
  const cliente = ((clienteRes[0] as any[]) || [])[0] || null;
  const cot = ((cotRes[0] as any[]) || [])[0] || null;

  return {
    items,
    fechaPrimeraConvocatoria: servicio?.c_fecha_primera_convocatoria ?? null,
    fechaSegundaConvocatoria: servicio?.c_fecha_segunda_convocatoria ?? null,
    clienteNombre: cliente?.c_nombre_ph_empresa ?? null,
    estadoCotizacion: cot?.c_cot_status ?? null,
  };
}

async function leerReservasDeCotizacion(cotizacionId: string): Promise<ReservaEquipo[]> {
  const snap = await appagendaDb
    .collection(RESERVAS_COLLECTION)
    .where('cotizacionId', '==', cotizacionId)
    .get();
  return snap.docs.map(docToReserva).sort((a, b) => a.tipoActivo.localeCompare(b.tipoActivo));
}

async function calcularDisponibilidadDeDias(diaKeys: string[]): Promise<DisponibilidadTipo[]> {
  if (diaKeys.length === 0) return [];

  const [activasPorTipo, reservas] = await Promise.all([
    contarUnidadesActivasPorTipo(),
    obtenerReservasPorDias(diaKeys),
  ]);
  const mapa = calcularDisponibilidad(activasPorTipo, reservas, diaKeys);

  return TIPOS_ACTIVO.map(
    (t) =>
      mapa.get(t) || {
        tipoActivo: t,
        activas: activasPorTipo[t] || 0,
        comprometidas: 0,
        tentativas: 0,
        disponibles: activasPorTipo[t] || 0,
      }
  );
}

function mismosDias(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const ordenA = [...a].sort();
  const ordenB = [...b].sort();
  return ordenA.every((dia, i) => dia === ordenB[i]);
}

export async function sincronizarReservasDesdeItems(
  cotizacionId: string,
  usuario = 'sistema'
): Promise<ResultadoReservasDesdeItems> {
  const id = String(cotizacionId).trim();
  const datos = await leerCotizacion(id);
  const { equipos, lineas } = calcularEquiposDeItems(datos.items);

  const fechaEvento = parseFechaEvento(datos.fechaPrimeraConvocatoria);
  const diaKeys = construirDiaKeys([
    datos.fechaPrimeraConvocatoria,
    datos.fechaSegundaConvocatoria,
  ]);

  const salidaSinSincronizar = async (
    motivo: MotivoSinSincronizar
  ): Promise<ResultadoReservasDesdeItems> => ({
    cotizacionId: id,
    equipos,
    lineas,
    reservas: await leerReservasDeCotizacion(id),
    disponibilidad: await calcularDisponibilidadDeDias(diaKeys),
    cobertura: [],
    diaKeys,
    estadoCotizacion: datos.estadoCotizacion,
    sincronizado: false,
    motivo,
    cambios: [],
    avisos: [],
  });

  if (!fechaEvento || diaKeys.length === 0) return salidaSinSincronizar('sin-fecha');

  if (datos.estadoCotizacion === 'not_approved') return salidaSinSincronizar('no-aprobada');

  const diaKeyPrincipal = diaKeyDeFecha(fechaEvento);
  const ultimoDia = ultimoDiaKey(diaKeys) || diaKeyPrincipal;
  if (ultimoDia < diaKeyHoy()) return salidaSinSincronizar('evento-pasado');

  const estadoDeseado: ReservaEstado =
    datos.estadoCotizacion === 'approved' ? 'confirmada' : 'tentativa';

  const cambios: string[] = [];
  const avisos: AvisoReserva[] = [];

  await appagendaDb.runTransaction(async (tx) => {
    const snap = await tx.get(
      appagendaDb.collection(RESERVAS_COLLECTION).where('cotizacionId', '==', id)
    );
    const existentes = snap.docs.map(docToReserva);
    const idsExistentes = new Set(snap.docs.map((d) => d.id));

    const objetivoPorTipo = new Map<TipoActivo, number>(
      equipos.map((e) => [e.tipoActivo, e.cantidad])
    );
    const tipos = new Set<TipoActivo>([
      ...objetivoPorTipo.keys(),
      ...existentes.map((r) => r.tipoActivo),
    ]);

    const ahora = new Date();
    const refDe = (docId: string) => appagendaDb.collection(RESERVAS_COLLECTION).doc(docId);

    const anotar = (
      reserva: Pick<ReservaEquipo, 'id' | 'tipoActivo' | 'cantidad' | 'unidadNombres' | 'unidadIds'>,
      entrada: Omit<
        Parameters<typeof registrarEvento>[1],
        'reservaId' | 'cotizacionId' | 'fuente' | 'usuario' | 'fecha' | 'clienteNombre' | 'tipoActivo'
      >
    ) =>
      registrarEvento(tx, {
        reservaId: reserva.id,
        cotizacionId: id,
        clienteNombre: datos.clienteNombre,
        tipoActivo: reserva.tipoActivo,
        fuente: 'sincronizacion',
        usuario,
        fecha: ahora,
        unidadNombres: reserva.unidadNombres,
        unidadIds: reserva.unidadIds,
        ...entrada,
      });

    for (const tipo of tipos) {
      const etiqueta = TIPO_ACTIVO_LABELS[tipo] || tipo;
      const pedidoItems = objetivoPorTipo.get(tipo) || 0;
      const delTipo = existentes.filter((r) => r.tipoActivo === tipo);

      const ajusteLogistica = Math.max(
        0,
        ...delTipo.filter((r) => r.estado !== 'cancelada').map((r) => r.cantidadLogistica || 0)
      );
      const objetivo = pedidoItems > 0 ? Math.max(pedidoItems, ajusteLogistica) : 0;

      const movidas = delTipo.filter((r) => ESTADOS_MOVIDOS.includes(r.estado));
      const yaMovido = movidas.reduce((acc, r) => acc + r.cantidad, 0);
      if (yaMovido > 0 && objetivo < yaMovido) {
        avisos.push({
          nivel: 'advertencia',
          tipoActivo: tipo,
          mensaje:
            `De "${etiqueta}" ya salieron ${yaMovido} de bodega y los ítems ahora piden ${objetivo}. ` +
            `Lo que ya se movió no se toca.`,
        });
      }
      let restante = Math.max(objetivo - yaMovido, 0);

      const abiertas = delTipo
        .filter((r) => ESTADOS_ABIERTOS.includes(r.estado))
        .sort(
          (a, b) =>
            b.unidadIds.length - a.unidadIds.length ||
            (a.createdAt || '').localeCompare(b.createdAt || '')
        );
      const reutilizables = delTipo.filter(
        (r) => r.estado === 'cancelada' && r.unidadIds.length === 0
      );

      const principal = abiertas[0] || reutilizables[0] || null;

      const alinearEstado = (reserva: ReservaEquipo) => {
        if (!ESTADOS_ABIERTOS.includes(reserva.estado)) return;
        if (reserva.estado === estadoDeseado) return;
        tx.update(refDe(reserva.id), {
          estado: estadoDeseado,
          updatedAt: ahora,
          updatedBy: usuario,
        });
        anotar(reserva, {
          tipo: 'estado',
          cantidad: reserva.cantidad,
          resumen:
            `La reserva de ${reserva.cantidad} × "${etiqueta}" quedó "${estadoDeseado}" al ` +
            `sincronizar con los ítems de la cotización.`,
          estadoAnterior: reserva.estado,
          estadoNuevo: estadoDeseado,
        });
        cambios.push(`"${etiqueta}" quedó como ${estadoDeseado}.`);
      };

      for (const extra of abiertas.slice(1)) {
        if (extra.unidadIds.length > 0) {
          restante = Math.max(restante - extra.cantidad, 0);
          alinearEstado(extra);
          avisos.push({
            nivel: 'advertencia',
            tipoActivo: tipo,
            mensaje:
              `Hay otra reserva de "${etiqueta}" con ${extra.unidadIds.length} equipo(s) ya asignado(s); ` +
              `se dejó como está y cuenta para el total.`,
          });
          continue;
        }
        tx.delete(refDe(extra.id));
        anotar(extra, {
          tipo: 'eliminada',
          cantidad: extra.cantidad,
          resumen:
            `Se consolidó una línea repetida de "${etiqueta}" (${extra.cantidad} equipo(s), sin ` +
            `equipos asignados): la cotización queda con una sola reserva de ese tipo.`,
          estadoAnterior: extra.estado,
          diaKeysAnterior: extra.diaKeys,
        });
        cambios.push(`Se consolidó una línea repetida de "${etiqueta}".`);
      }

      if (restante === 0) {
        if (!principal || principal.estado === 'cancelada') continue;

        if (principal.unidadIds.length > 0) {
          alinearEstado(principal);
          avisos.push({
            nivel: 'advertencia',
            tipoActivo: tipo,
            mensaje:
              `Ningún ítem pide "${etiqueta}", pero Logística tiene ${principal.unidadIds.length} ` +
              `equipo(s) asignado(s) a esa reserva. Revísalo en Agendas › Logística › Reservas.`,
          });
          continue;
        }
        if (principal.origen === 'items') {
          tx.delete(refDe(principal.id));
          anotar(principal, {
            tipo: 'eliminada',
            cantidad: principal.cantidad,
            resumen:
              `Ningún ítem de la cotización pide "${etiqueta}": se quitó la reserva de ` +
              `${principal.cantidad} equipo(s).`,
            estadoAnterior: principal.estado,
            diaKeysAnterior: principal.diaKeys,
          });
          cambios.push(`Se quitó "${etiqueta}": ningún ítem lo pide.`);
        } else {
          tx.update(refDe(principal.id), {
            estado: 'cancelada',
            updatedAt: ahora,
            updatedBy: usuario,
          });
          anotar(principal, {
            tipo: 'estado',
            cantidad: principal.cantidad,
            resumen:
              `Ningún ítem de la cotización pide "${etiqueta}": la reserva manual se canceló ` +
              `(no se borra, para no perder el rastro).`,
            estadoAnterior: principal.estado,
            estadoNuevo: 'cancelada',
          });
          cambios.push(`Se canceló la reserva manual de "${etiqueta}": ningún ítem lo pide.`);
        }
        continue;
      }

      if (principal) {
        const minimoPorAsignadas = principal.unidadIds.length;
        const cantidadFinal = Math.max(restante, minimoPorAsignadas);
        if (cantidadFinal > restante) {
          avisos.push({
            nivel: 'advertencia',
            tipoActivo: tipo,
            mensaje:
              `"${etiqueta}": los ítems piden ${restante}, pero ya hay ${minimoPorAsignadas} ` +
              `equipo(s) asignado(s). Se dejó en ${minimoPorAsignadas}; quita la asignación para bajarlo.`,
          });
        }

        const parche: Record<string, any> = {};
        if (principal.cantidad !== cantidadFinal) parche.cantidad = cantidadFinal;
        if (principal.cantidadItems !== pedidoItems) parche.cantidadItems = pedidoItems;
        const ajusteQueda =
          principal.estado !== 'cancelada' && (principal.cantidadLogistica || 0) > pedidoItems
            ? principal.cantidadLogistica
            : null;
        if (principal.cantidadLogistica !== ajusteQueda) parche.cantidadLogistica = ajusteQueda;
        if (principal.estado !== estadoDeseado) parche.estado = estadoDeseado;
        if (principal.diaKeyPrincipal !== diaKeyPrincipal || !mismosDias(principal.diaKeys, diaKeys)) {
          parche.fechaEvento = fechaEvento;
          parche.diaKeys = diaKeys;
          parche.diaKeyPrincipal = diaKeyPrincipal;
        }
        if (principal.clienteNombre !== datos.clienteNombre) {
          parche.clienteNombre = datos.clienteNombre;
        }
        if (principal.origen !== 'items') parche.origen = 'items';

        if (Object.keys(parche).length > 0) {
          tx.update(refDe(principal.id), { ...parche, updatedAt: ahora, updatedBy: usuario });

          if (parche.cantidad !== undefined) {
            anotar(principal, {
              tipo: 'cantidad',
              cantidad: cantidadFinal,
              resumen:
                `Los ítems de la cotización cambiaron: "${etiqueta}" pasó de ` +
                `${principal.cantidad} a ${cantidadFinal}.`,
              cantidadAnterior: principal.cantidad,
              cantidadNueva: cantidadFinal,
            });
          }
          if (parche.diaKeys) {
            anotar(principal, {
              tipo: 'fechas',
              cantidad: cantidadFinal,
              resumen:
                `El evento se movió: la reserva de "${etiqueta}" pasó de ` +
                `${formatearRangoDiaKeys(principal.diaKeys, principal.diaKeyPrincipal)} a ` +
                `${formatearRangoDiaKeys(diaKeys, diaKeyPrincipal)}.`,
              diaKeysAnterior: principal.diaKeys,
              diaKeysNuevo: diaKeys,
            });
          }
          if (parche.estado) {
            anotar(principal, {
              tipo: 'estado',
              cantidad: cantidadFinal,
              resumen:
                `La reserva de "${etiqueta}" quedó "${estadoDeseado}" al sincronizar con los ` +
                `ítems de la cotización.`,
              estadoAnterior: principal.estado,
              estadoNuevo: estadoDeseado,
            });
          }

          if (parche.cantidad !== undefined) {
            cambios.push(`"${etiqueta}": ${principal.cantidad} → ${cantidadFinal}.`);
          } else if (parche.diaKeys) {
            cambios.push(`"${etiqueta}" se movió a la fecha del evento.`);
          } else if (parche.estado) {
            cambios.push(`"${etiqueta}" quedó como ${estadoDeseado}.`);
          }
        }
        continue;
      }

      const idDeterministico = `${id.replace(/[^A-Za-z0-9_-]/g, '-')}__${tipo}`;
      const ref = idsExistentes.has(idDeterministico)
        ? appagendaDb.collection(RESERVAS_COLLECTION).doc()
        : refDe(idDeterministico);

      tx.set(ref, {
        cotizacionId: id,
        clienteNombre: datos.clienteNombre,
        tipoActivo: tipo,
        cantidad: restante,
        cantidadItems: pedidoItems,
        cantidadLogistica: null,
        unidadIds: [],
        unidadNombres: [],
        estado: estadoDeseado,
        origen: 'items',
        fechaEvento,
        diaKeys,
        diaKeyPrincipal,
        notas: null,
        entregadaEn: null,
        entregadaPor: null,
        devueltaEn: null,
        devueltaPor: null,
        createdAt: ahora,
        createdBy: usuario,
        updatedAt: ahora,
        updatedBy: usuario,
      });
      anotar(
        { id: ref.id, tipoActivo: tipo, cantidad: restante, unidadNombres: [], unidadIds: [] },
        {
          tipo: 'creada',
          cantidad: restante,
          resumen:
            `Los ítems de la cotización piden ${restante} × "${etiqueta}": se creó la reserva ` +
            `para ${formatearRangoDiaKeys(diaKeys, diaKeyPrincipal)}.`,
          estadoNuevo: estadoDeseado,
          cantidadNueva: restante,
          diaKeysNuevo: diaKeys,
        }
      );
      cambios.push(`Se reservó ${restante} × "${etiqueta}".`);
    }
  });

  const [reservas, disponibilidad] = await Promise.all([
    leerReservasDeCotizacion(id),
    calcularDisponibilidadDeDias(diaKeys),
  ]);

  const deDosConvocatorias = lineas.filter((linea) => linea.dosConvocatorias);
  if (deDosConvocatorias.length > 0 && !parseFechaEvento(datos.fechaSegundaConvocatoria)) {
    const nombres = deDosConvocatorias.map((linea) => `"${linea.nombreItem.trim()}"`).join(', ');
    avisos.push({
      nivel: 'advertencia',
      mensaje:
        `${nombres} es para dos convocatorias, pero la cotización no tiene una fecha de segunda ` +
        `convocatoria válida: el equipo quedó reservado solo para el ${formatearDiaKey(diaKeyPrincipal, false)}. ` +
        `Registra la segunda convocatoria y la reserva se extiende sola hasta ese día.`,
    });
  }

  const fechaTexto =
    diaKeys.length > 1
      ? `los días del evento (${formatearRangoDiaKeys(diaKeys, diaKeyPrincipal)})`
      : `el ${formatearDiaKey(diaKeyPrincipal, false)}`;
  const equiposQueSalen = equipos.map((equipo) => {
    const ajuste = Math.max(
      0,
      ...reservas
        .filter((r) => r.tipoActivo === equipo.tipoActivo && r.estado !== 'cancelada')
        .map((r) => r.cantidadLogistica || 0)
    );
    return ajuste > equipo.cantidad ? { ...equipo, cantidad: ajuste } : equipo;
  });
  const cobertura = calcularCobertura(equiposQueSalen, disponibilidad, reservas, diaKeys);

  for (const cob of cobertura) {
    const etiqueta = TIPO_ACTIVO_LABELS[cob.tipoActivo] || cob.tipoActivo;

    if (cob.activas === 0) {
      avisos.push({
        nivel: cob.bloquea ? 'critico' : 'advertencia',
        tipoActivo: cob.tipoActivo,
        mensaje: `No hay ninguna unidad activa de "${etiqueta}" en bodega, y esta cotización pide ${cob.pedido}.`,
      });
      continue;
    }
    if (cob.faltante === 0) continue;

    const cuenta =
      `Se necesitan ${cob.pedido} y solo quedan ${Math.max(cob.libres, 0)} para ${fechaTexto} ` +
      `(${cob.activas} en bodega, el resto comprometido por otras cotizaciones).`;

    avisos.push({
      nivel: cob.bloquea ? 'critico' : 'advertencia',
      tipoActivo: cob.tipoActivo,
      mensaje: cob.bloquea
        ? `No alcanza "${etiqueta}": faltan ${cob.faltante}. ${cuenta} La cotización está aprobada, ` +
          `así que este equipo ya está prometido: hay que alquilar, mover una asamblea o ajustar la cotización.`
        : `Ojo con "${etiqueta}": faltarían ${cob.faltante}. ${cuenta} Como la cotización todavía no ` +
          `está aprobada no bloquea nada, pero al aprobarla queda en sobrecupo.`,
    });
  }

  return {
    cotizacionId: id,
    equipos,
    lineas,
    reservas,
    disponibilidad,
    cobertura,
    diaKeys,
    estadoCotizacion: datos.estadoCotizacion,
    sincronizado: true,
    motivo: null,
    cambios,
    avisos,
  };
}

export interface ReservasTrasCambioDeItem {
  reservas: Pick<ResultadoReservasDesdeItems, 'sincronizado' | 'motivo' | 'cambios' | 'avisos'> | null;
  reservasWarning: string | null;
}

const CAMPOS_ITEM_CON_EQUIPO = new Set(['c_nombre_dp', 'c_id_alegra', 'c_name', 'c_descripcion', 'c_cantidad']);

export async function sincronizarReservasTrasCambioDeItem({
  cotizacionId,
  antes,
  despues,
  campos,
  usuario,
}: {
  cotizacionId: string | null | undefined;
  antes?: ItemCotizacion | null;
  despues?: ItemCotizacion | null;
  campos?: string[];
  usuario?: string;
}): Promise<ReservasTrasCambioDeItem> {
  const id = String(cotizacionId ?? '').trim();
  const mueveEquipo = (antes && servicioDeItem(antes)) || (despues && servicioDeItem(despues));
  const tocaEquipo = !campos || campos.some((campo) => CAMPOS_ITEM_CON_EQUIPO.has(campo));
  if (!id || !mueveEquipo || !tocaEquipo) return { reservas: null, reservasWarning: null };

  try {
    const { sincronizado, motivo, cambios, avisos } = await sincronizarReservasDesdeItems(
      id,
      usuario || 'sistema'
    );
    return { reservas: { sincronizado, motivo, cambios, avisos }, reservasWarning: null };
  } catch (error) {
    console.error(`[reservas] No se pudo sincronizar la cotización ${id} tras cambiar un ítem:`, error);
    return {
      reservas: null,
      reservasWarning:
        'El ítem se guardó, pero no se pudieron actualizar las reservas de equipos. Se reintentan al abrir la pestaña Detalles.',
    };
  }
}
