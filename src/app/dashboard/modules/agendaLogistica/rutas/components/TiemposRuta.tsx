"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Building2, Clock, Flag, PlayCircle, Timer } from "lucide-react";
import {
  formatearMinutos, formatearPesos, minutosDeJornada, sugerenciaDeRuta, type TarifaAplicable,
} from "@/lib/rutas-tarifas";
import type { Ruta } from "../types";
import { formatearDuracion, formatearHora, horaEnRuta, recorridoDeRuta } from "../types";

/**
 * Las horas de la ruta en la lista: inicio, último servicio y llegada a la
 * oficina, con los dos tiempos (el recorrido, hasta el último servicio, y toda
 * la ruta, hasta la oficina) y, con el valor hora del conductor, lo que vale
 * cada uno. El sugerido es el de toda la ruta.
 */
export default function TiemposRuta({
  ruta,
  enLinea = false,
  tarifas,
}: {
  ruta: Pick<Ruta, "estado" | "iniciada_at" | "finalizada_at" | "fecha_inicio" | "paradas">;
  enLinea?: boolean;
  /** Las vigentes del conductor; sin ellas no se muestran valores. */
  tarifas?: TarifaAplicable[];
}) {
  const { finServicios, pendientes } = useMemo(() => recorridoDeRuta(ruta), [ruta]);
  const sugerencia = useMemo(() => (tarifas ? sugerenciaDeRuta(ruta, tarifas) : null), [ruta, tarifas]);
  const corriendo = ruta.estado === "en_curso" && !!ruta.iniciada_at && pendientes > 0;
  const terminoServicios = pendientes === 0 && !!finServicios;
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    if (!corriendo) return;
    setAhora(Date.now());
    const reloj = setInterval(() => setAhora(Date.now()), 60_000);
    return () => clearInterval(reloj);
  }, [corriendo]);

  if (!ruta.iniciada_at) {
    return ruta.estado === "planeada" ? (
      <p className="mt-1.5 text-[13px] text-muted-foreground">Todavía no ha iniciado</p>
    ) : null;
  }

  const valorRecorrido = sugerencia?.recorrido.valor ?? null;
  const valorToda = sugerencia?.valor ?? null;

  return (
    <div className={`mt-1.5 text-[13px] text-muted-foreground ${enLinea ? "flex flex-wrap gap-x-4 gap-y-0.5" : "space-y-0.5"}`}>
      <p className="flex items-center gap-1.5" title={`Inició: ${formatearHora(ruta.iniciada_at)} (hora de Colombia)`}>
        <PlayCircle className="h-3.5 w-3.5 flex-shrink-0" />
        Inició {horaEnRuta(ruta.iniciada_at, ruta.fecha_inicio)}
      </p>
      {terminoServicios && finServicios && (
        <p className="flex items-center gap-1.5" title={`Último servicio: ${formatearHora(finServicios)} (hora de Colombia)`}>
          <Flag className="h-3.5 w-3.5 flex-shrink-0" />
          Último servicio {horaEnRuta(finServicios, ruta.fecha_inicio)}
        </p>
      )}
      {terminoServicios ? (
        <p
          className="flex items-center gap-1.5 font-medium text-foreground tabular-nums"
          title="Recorrido: del inicio al último servicio"
        >
          <Timer className="h-3.5 w-3.5 flex-shrink-0" />
          Recorrido {formatearMinutos(minutosDeJornada(ruta.iniciada_at, finServicios))}
          {valorRecorrido !== null && <span className="font-normal text-muted-foreground">· {formatearPesos(valorRecorrido)}</span>}
        </p>
      ) : (
        corriendo && (
          <p className="flex items-center gap-1.5 font-medium text-foreground tabular-nums" title="Desde que se inició">
            <Timer className="h-3.5 w-3.5 flex-shrink-0" />
            Lleva {formatearDuracion(ruta.iniciada_at, null, ahora)}
          </p>
        )
      )}
      {ruta.finalizada_at ? (
        <>
          <p
            className="flex items-center gap-1.5"
            title={`Llegó a la oficina: ${formatearHora(ruta.finalizada_at)} (hora de Colombia)`}
          >
            <Building2 className="h-3.5 w-3.5 flex-shrink-0" />
            Llegó a la oficina {horaEnRuta(ruta.finalizada_at, ruta.fecha_inicio)}
          </p>
          <p
            className="flex items-center gap-1.5 font-medium text-foreground tabular-nums"
            title="Toda la ruta: de la salida a la llegada a la oficina, con el regreso y la entrega del equipo. Es la que se sugiere cobrar, minuto a minuto"
          >
            <Clock className="h-3.5 w-3.5 flex-shrink-0" />
            Toda la ruta {formatearMinutos(minutosDeJornada(ruta.iniciada_at, ruta.finalizada_at))}
            {valorToda !== null && <span className="font-normal text-muted-foreground">· {formatearPesos(valorToda)} sugerido</span>}
          </p>
        </>
      ) : (
        terminoServicios &&
        ruta.estado === "en_curso" && (
          <p className="flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
            <Building2 className="h-3.5 w-3.5 flex-shrink-0" />
            Falta llegar a la oficina
          </p>
        )
      )}
    </div>
  );
}
