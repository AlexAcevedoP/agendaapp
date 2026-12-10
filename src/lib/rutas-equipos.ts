import { appagendaDb } from "@/../lib/firebase-admin-appagenda";
import { RESERVAS_COLLECTION, docToReserva } from "@/lib/reservas-admin";
import { TIPO_ACTIVO_LABELS } from "@/app/dashboard/modules/agendaLogistica/inventario/types/unidades";
import type { TipoActivo } from "@/app/dashboard/modules/agendaLogistica/inventario/types/unidades";
import {
  minimoPorItems,
  type ReservaEstado,
} from "@/app/dashboard/modules/agendaLogistica/inventario/types/reservas";

export interface EquipoDeParada {
  reservaId: string;
  tipo: TipoActivo;
  nombre: string;
  cantidad: number;
  minimo: number;
  cantidadLogistica: number | null;
  extensiones: number;
  cables: number;
  unidades: string[];
  estado: ReservaEstado;
}

const MAX_COTS_POR_CONSULTA = 10;

export async function equiposPorCotizacion(
  cotIds: string[]
): Promise<Map<string, EquipoDeParada[]> | null> {
  const unicos = Array.from(new Set(cotIds.filter(Boolean)));
  if (unicos.length === 0) return new Map();

  try {
    const mapa = new Map<string, EquipoDeParada[]>();

    const lotes: string[][] = [];
    for (let i = 0; i < unicos.length; i += MAX_COTS_POR_CONSULTA) {
      lotes.push(unicos.slice(i, i + MAX_COTS_POR_CONSULTA));
    }
    const snaps = await Promise.all(
      lotes.map((lote) =>
        appagendaDb.collection(RESERVAS_COLLECTION).where("cotizacionId", "in", lote).get()
      )
    );

    for (const snap of snaps) {
      for (const doc of snap.docs) {
        const reserva = docToReserva(doc);
        if (reserva.estado === "cancelada") continue;

        const lista = mapa.get(reserva.cotizacionId) ?? [];
        lista.push({
          reservaId: reserva.id,
          tipo: reserva.tipoActivo,
          nombre: TIPO_ACTIVO_LABELS[reserva.tipoActivo] ?? reserva.tipoActivo,
          cantidad: reserva.cantidad,
          minimo: minimoPorItems(reserva),
          cantidadLogistica: reserva.cantidadLogistica,
          extensiones: reserva.extensiones,
          cables: reserva.cables,
          unidades: reserva.unidadNombres ?? [],
          estado: reserva.estado,
        });
        mapa.set(reserva.cotizacionId, lista);
      }
    }

    for (const lista of mapa.values()) {
      lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
    }
    return mapa;
  } catch (error) {
    console.error("equiposPorCotizacion error:", error);
    return null;
  }
}

export async function anidarEquipos<T extends { cot_id: string }>(
  paradas: T[]
): Promise<Array<T & { equipos: EquipoDeParada[] | null }>> {
  const mapa = await equiposPorCotizacion(paradas.map((p) => p.cot_id));
  return paradas.map((p) => ({
    ...p,
    equipos: mapa === null ? null : mapa.get(p.cot_id) ?? [],
  }));
}
