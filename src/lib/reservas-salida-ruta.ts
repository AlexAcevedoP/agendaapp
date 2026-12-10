import { appagendaDb } from "@/../lib/firebase-admin-appagenda";
import { RESERVAS_COLLECTION, docToReserva } from "@/lib/reservas-admin";
import { registrarEvento } from "@/lib/reservas-historial";
import { TIPO_ACTIVO_LABELS } from "@/app/dashboard/modules/agendaLogistica/inventario/types/unidades";
import type { TipoActivo } from "@/app/dashboard/modules/agendaLogistica/inventario/types/unidades";
import { esClaveDiligencia, type TipoParada } from "@/lib/rutas";

const MAX_COTS_POR_CONSULTA = 10;

export interface SalidaPorRuta {
  /** Reservas que pasaron a "entregada". */
  registradas: number;
  /** Reservas que siguen tentativas: bodega no las ha confirmado, no salen solas. */
  tentativas: number;
  /** Reservas que no se pudieron mover (se quedan como estaban). */
  fallidas: number;
}

/** Los servicios de la ruta que sacan equipo de bodega: los que llevan entrega. */
export function cotsQueSacanEquipo(
  paradas: Array<{ cot_id: string; tipo: TipoParada; clase?: string }>
): string[] {
  return Array.from(
    new Set(
      paradas
        .filter(
          (p) =>
            p.clase !== "diligencia" &&
            !esClaveDiligencia(p.cot_id) &&
            (p.tipo === "entrega" || p.tipo === "entrega_recogida")
        )
        .map((p) => p.cot_id)
    )
  );
}

/**
 * Al armar la ruta el equipo de sus servicios ya quedó comprometido con ese
 * viaje: la salida de bodega se registra sola, con su bitácora, igual que si
 * bodega le hubiera dado "Registrar salida".
 *
 * Solo mueve lo que está `confirmada`. Lo tentativo se deja quieto (bodega no
 * lo ha aprobado) y lo que ya salió o volvió no se toca. Nunca lanza: la ruta
 * ya quedó guardada y no se deshace porque el inventario no responda.
 */
export async function registrarSalidaPorRuta(
  cots: string[],
  ruta: { codigo: string | null; id: number },
  usuario: string
): Promise<SalidaPorRuta> {
  const resultado: SalidaPorRuta = { registradas: 0, tentativas: 0, fallidas: 0 };
  const unicos = Array.from(new Set(cots.filter(Boolean)));
  if (unicos.length === 0) return resultado;

  const nombreRuta = ruta.codigo || `ruta ${ruta.id}`;
  const firma = `Ruta ${nombreRuta} — ${usuario}`;

  try {
    const lotes: string[][] = [];
    for (let i = 0; i < unicos.length; i += MAX_COTS_POR_CONSULTA) {
      lotes.push(unicos.slice(i, i + MAX_COTS_POR_CONSULTA));
    }
    const snaps = await Promise.all(
      lotes.map((lote) =>
        appagendaDb.collection(RESERVAS_COLLECTION).where("cotizacionId", "in", lote).get()
      )
    );

    const porMover: string[] = [];
    for (const snap of snaps) {
      for (const doc of snap.docs) {
        const estado = doc.data()?.estado;
        if (estado === "tentativa") resultado.tentativas++;
        if (estado === "confirmada") porMover.push(doc.id);
      }
    }

    const movidas = await Promise.allSettled(
      porMover.map((id) =>
        appagendaDb.runTransaction(async (tx) => {
          const ref = appagendaDb.collection(RESERVAS_COLLECTION).doc(id);
          const snap = await tx.get(ref);
          if (!snap.exists) return false;
          const actual = docToReserva(snap);
          // Otro se adelantó (bodega, el conductor): gana él.
          if (actual.estado !== "confirmada") return false;

          const ahora = new Date();
          tx.update(ref, {
            estado: "entregada",
            entregadaEn: ahora,
            entregadaPor: firma,
            updatedAt: ahora,
            updatedBy: firma,
          });

          const etiqueta = TIPO_ACTIVO_LABELS[actual.tipoActivo as TipoActivo] || actual.tipoActivo;
          const conQue =
            actual.unidadNombres.length > 0
              ? `con ${actual.unidadNombres.length} equipo(s): ${actual.unidadNombres.join(", ")}`
              : "sin equipos asignados";
          registrarEvento(tx, {
            reservaId: id,
            cotizacionId: actual.cotizacionId,
            clienteNombre: actual.clienteNombre,
            tipoActivo: actual.tipoActivo,
            cantidad: actual.cantidad,
            tipo: "estado",
            resumen:
              `Salió de bodega ${actual.cantidad} × "${etiqueta}" ${conQue}. ` +
              `La salida se registró sola al poner el servicio en la ruta ${nombreRuta}.`,
            fuente: "bodega",
            usuario: firma,
            fecha: ahora,
            estadoAnterior: "confirmada",
            estadoNuevo: "entregada",
            unidadNombres: actual.unidadNombres,
            unidadIds: actual.unidadIds,
          });
          return true;
        })
      )
    );

    for (const m of movidas) {
      if (m.status === "fulfilled") {
        if (m.value) resultado.registradas++;
      } else {
        resultado.fallidas++;
        console.error("registrarSalidaPorRuta: reserva no movida:", m.reason);
      }
    }
  } catch (error) {
    console.error("registrarSalidaPorRuta error:", error);
    resultado.fallidas++;
  }

  return resultado;
}
