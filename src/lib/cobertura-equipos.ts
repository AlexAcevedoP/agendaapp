import {
  esBloqueante,
  type CoberturaTipo,
  type DisponibilidadTipo,
  type ReservaEquipo,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/reservas';
import type { EquipoRequerido } from '@/lib/equipos-por-item';

export function calcularCobertura(
  equipos: EquipoRequerido[],
  disponibilidad: DisponibilidadTipo[],
  reservasPropias: ReservaEquipo[],
  diaKeys: string[]
): CoberturaTipo[] {
  return equipos.map((equipo) => {
    const disp = disponibilidad.find((d) => d.tipoActivo === equipo.tipoActivo);
    const activas = disp?.activas || 0;

    const propio = reservasPropias
      .filter(
        (r) =>
          r.tipoActivo === equipo.tipoActivo &&
          esBloqueante(r.estado) &&
          r.diaKeys.some((d) => diaKeys.includes(d))
      )
      .reduce((acc, r) => acc + r.cantidad, 0);

    const libres = (disp?.disponibles ?? activas) + propio;

    return {
      tipoActivo: equipo.tipoActivo,
      pedido: equipo.cantidad,
      activas,
      libres,
      faltante: Math.max(equipo.cantidad - libres, 0),
      bloquea: propio > 0,
    };
  });
}
