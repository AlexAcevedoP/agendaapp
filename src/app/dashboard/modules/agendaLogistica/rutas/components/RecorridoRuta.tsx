"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Building2, Car, Clock, PencilLine, Route as RouteIcon } from "lucide-react";
import {
  JORNADA_LARGA_MIN, TEXTO_SIN_SUGERENCIA, formatearMinutos, formatearPesos, minutosDeJornada, sugerenciaDeRuta,
  type SugerenciaRuta, type TarifaAplicable,
} from "@/lib/rutas-tarifas";
import type { EntradaBitacora } from "../hooks/useSeguimiento";
import type { Ruta, VisitaRuta } from "../types";
import { formatearDuracion, formatearHora, horaEnRuta, recorridoDeRuta } from "../types";
import { botonTexto } from "./ui";

const QUE: Record<VisitaRuta["que"], string> = {
  entrega: "Entregó",
  recogida: "Recogió",
  no_se_pudo: "No se pudo",
};

function tonoPunto(v: VisitaRuta): string {
  if (v.que === "no_se_pudo") return "bg-rose-500 ring-rose-500/25";
  if (v.novedad) return "bg-amber-500 ring-amber-500/25";
  return "bg-emerald-500 ring-emerald-500/25";
}

const FILA =
  "grid grid-cols-[4.5rem_1rem_minmax(0,1fr)] gap-x-2 @2xl:grid-cols-[6.75rem_1.25rem_minmax(0,1fr)] @2xl:gap-x-2.5";

function Punto({
  hora, titulo, tono, children,
}: {
  hora: string;
  titulo: React.ReactNode;
  tono: string;
  children?: React.ReactNode;
}) {
  return (
    <li className={FILA}>
      <span className="pt-px text-right text-[13px] text-muted-foreground tabular-nums">{hora}</span>
      <span className="flex justify-center pt-1">
        <span className={`h-3 w-3 rounded-full ring-4 ${tono}`} aria-hidden />
      </span>
      <span className="min-w-0 text-sm text-foreground">
        {titulo}
        {children}
      </span>
    </li>
  );
}

function Tramo({
  children, punteado = false, title,
}: {
  children: React.ReactNode;
  punteado?: boolean;
  title?: string;
}) {
  return (
    <li className={FILA} title={title}>
      <span />
      <span className="flex justify-center">
        <span
          className={`min-h-9 ${punteado ? "border-l-2 border-dashed border-border" : "w-0.5 bg-border"}`}
          aria-hidden
        />
      </span>
      <span className="flex items-center gap-1.5 py-2 text-[13px] text-muted-foreground @max-2xl:flex-wrap">{children}</span>
    </li>
  );
}

/**
 * Los dos tiempos, cada uno con lo que vale al valor hora del conductor: el
 * recorrido (hasta el último servicio) y toda la ruta (hasta la llegada a la
 * oficina). El sugerido es el de toda la ruta.
 */
function TiemposYValores({
  ruta, finServicios, sugerencia,
}: {
  ruta: Ruta;
  finServicios: string | null;
  sugerencia: SugerenciaRuta | null;
}) {
  const recorrido = minutosDeJornada(ruta.iniciada_at, finServicios);
  const toda = minutosDeJornada(ruta.iniciada_at, ruta.finalizada_at);
  const valor = (n: number | null | undefined) => (sugerencia?.tarifa && n != null ? formatearPesos(n) : null);
  return (
    <div className="text-sm tabular-nums">
      <dl className="grid grid-cols-[auto_auto_auto] items-baseline justify-end gap-x-4 gap-y-1 text-right">
        <dt className="text-muted-foreground" title="Del inicio al último servicio">Recorrido</dt>
        <dd className="font-semibold text-foreground">{formatearMinutos(recorrido)}</dd>
        <dd className="text-foreground">{valor(sugerencia?.recorrido.valor) ?? ""}</dd>
        <dt className="text-muted-foreground" title="Del inicio a la llegada a la oficina: cuenta cada minuto">Toda la ruta</dt>
        <dd className="text-base font-semibold text-foreground">
          {ruta.finalizada_at ? formatearMinutos(toda) : <span className="text-sm font-medium text-amber-800 dark:text-amber-300">Falta la llegada</span>}
        </dd>
        <dd className="text-base font-semibold text-foreground">
          {ruta.finalizada_at ? valor(sugerencia?.valor) ?? "" : ""}
        </dd>
      </dl>
      {sugerencia && ruta.finalizada_at && (
        <p className="mt-1 text-right text-[13px] text-muted-foreground">
          {sugerencia.valor !== null && sugerencia.tarifa
            ? `Sugerido: toda la ruta × ${formatearPesos(sugerencia.tarifa.valor_hora)} la hora`
            : `Sin sugerido: ${TEXTO_SIN_SUGERENCIA[sugerencia.sin_sugerencia ?? "sin_horas"].toLowerCase()}`}
        </p>
      )}
    </div>
  );
}

export default function RecorridoRuta({
  ruta, tarifas, correccion, onCorregir,
}: {
  ruta: Ruta;
  /** Las vigentes del conductor; `undefined` mientras cargan (no se muestra el sugerido). */
  tarifas?: TarifaAplicable[];
  /** La corrección de horas más reciente, de la bitácora. */
  correccion?: EntradaBitacora | null;
  /** Sin esto no se ofrece corregir (ruta liquidada o cancelada). */
  onCorregir?: () => void;
}) {
  const { visitas, finServicios, pendientes } = useMemo(() => recorridoDeRuta(ruta), [ruta]);
  const sugerencia = useMemo(() => (tarifas ? sugerenciaDeRuta(ruta, tarifas) : null), [ruta, tarifas]);
  const enCurso = ruta.estado === "en_curso" && pendientes > 0;
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    if (!enCurso) return;
    setAhora(Date.now());
    const reloj = setInterval(() => setAhora(Date.now()), 60_000);
    return () => clearInterval(reloj);
  }, [enCurso]);

  if (!ruta.iniciada_at) return null;

  const dia = ruta.fecha_inicio;
  const terminoServicios = pendientes === 0 && !!finServicios;
  const ultimo = visitas.length ? visitas[visitas.length - 1].at : ruta.iniciada_at;

  return (
    <section className="rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
        <div>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <RouteIcon className="h-4 w-4 text-muted-foreground" />
            Recorrido y desplazamientos
          </h4>
          <p className="text-[13px] text-muted-foreground">
            Recorrido: del inicio al último servicio. Toda la ruta: hasta la llegada a la oficina.
          </p>
        </div>
        {terminoServicios ? (
          <TiemposYValores ruta={ruta} finServicios={finServicios} sugerencia={sugerencia} />
        ) : (
          <p className="text-right text-sm text-muted-foreground tabular-nums">
            Lleva{" "}
            <strong className="text-base font-semibold text-foreground">
              {formatearDuracion(ruta.iniciada_at, null, ahora)}
            </strong>
          </p>
        )}
      </header>

      {sugerencia && (sugerencia.jornada_larga || sugerencia.cruza_dia) && (
        <p className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>
            {sugerencia.cruza_dia
              ? "La llegada a la oficina quedó en otro día del inicio."
              : `Toda la ruta dura más de ${formatearMinutos(JORNADA_LARGA_MIN)}.`}{" "}
            Si el conductor la marcó tarde, corrige las horas: el sugerido cuenta cada minuto.
          </span>
        </p>
      )}

      {(correccion || onCorregir) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
          {correccion ? (
            <p className="flex min-w-0 items-start gap-2 text-[13px] text-sky-900 dark:text-sky-200">
              <Clock className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              <span className="min-w-0 break-words">
                <span className="font-medium">
                  Horas corregidas por {correccion.actor_nombre || correccion.actor.replace(/^logistica:/, "")} ·{" "}
                  {formatearHora(correccion.created_at)}
                </span>
                {correccion.detalle && <span className="block text-muted-foreground">{correccion.detalle}</span>}
              </span>
            </p>
          ) : (
            <p className="text-[13px] text-muted-foreground">¿Marcó tarde el inicio o la llegada? Corrígelos aquí.</p>
          )}
          {onCorregir && (
            <button type="button" onClick={onCorregir} className={`${botonTexto} max-sm:h-11`}>
              <PencilLine className="h-4 w-4" />
              Corregir horas
            </button>
          )}
        </div>
      )}

      <ol className="px-4 py-3">
        <Punto
          hora={horaEnRuta(ruta.iniciada_at, dia)}
          titulo={<span className="font-medium">Inició la ruta</span>}
          tono="bg-sky-500 ring-sky-500/25"
        />

        {visitas.map((v, i) => (
          <React.Fragment key={`${v.cot_id}-${v.que}`}>
            <Tramo title="Desde el registro anterior hasta este: incluye lo que tarda en el sitio antes de registrar">
              <Car className="h-3.5 w-3.5 flex-shrink-0" />
              <span className="tabular-nums">
                {v.desde ? formatearDuracion(v.desde, v.at) : "—"}
              </span>{" "}
              de desplazamiento
            </Tramo>
            <Punto
              hora={horaEnRuta(v.at, dia)}
              titulo={
                <>
                  <span className="font-medium">
                    {QUE[v.que]}
                    {v.novedad ? " con novedad" : ""}
                  </span>{" "}
                  · {v.nombre}{" "}
                  {v.codigo && <span className="font-mono text-[13px] text-muted-foreground">{v.codigo}</span>}
                </>
              }
              tono={tonoPunto(v)}
            >
              {terminoServicios && i === visitas.length - 1 && (
                <>
                  {" "}
                  <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-[13px] font-medium text-foreground">
                    Último servicio
                  </span>
                </>
              )}
            </Punto>
          </React.Fragment>
        ))}

        {enCurso && (
          <Tramo punteado title={`Desde ${formatearHora(ultimo)}`}>
            <Car className="h-3.5 w-3.5 flex-shrink-0" />
            En camino ·{" "}
            <span className="font-medium text-foreground tabular-nums">{formatearDuracion(ultimo, null, ahora)}</span>
            {visitas.length ? " desde el último registro" : " desde que inició"}
          </Tramo>
        )}

        {(ruta.finalizada_at || terminoServicios) && (
          <>
            <Tramo punteado title="Desde el último servicio hasta la llegada a la oficina">
              {ruta.finalizada_at && finServicios ? (
                <>
                  <Car className="h-3.5 w-3.5 flex-shrink-0" />
                  <span className="tabular-nums">{formatearDuracion(finServicios, ruta.finalizada_at)}</span> de
                  regreso y entrega del equipo
                </>
              ) : (
                "Regreso a la oficina"
              )}
            </Tramo>
            {ruta.finalizada_at ? (
              <Punto
                hora={horaEnRuta(ruta.finalizada_at, dia)}
                titulo={
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    Llegó a la oficina
                  </span>
                }
                tono="bg-slate-400 ring-slate-400/25"
              />
            ) : (
              ruta.estado === "en_curso" && (
                <Punto
                  hora="—"
                  titulo={
                    <span className="inline-flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
                      <Building2 className="h-4 w-4" />
                      Falta que marque la llegada a la oficina
                    </span>
                  }
                  tono="bg-background ring-amber-400/60"
                />
              )
            )}
          </>
        )}
      </ol>
    </section>
  );
}
