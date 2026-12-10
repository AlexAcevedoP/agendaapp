"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle, ArrowLeft, CheckCircle2, EyeOff, Inbox, Loader2, MessagesSquare, RefreshCw, Search, Sparkles, UserRound,
} from "lucide-react";
import {
  COLOR_FORMULARIO_UI, ESTADO_ENVIO_UI, ESTADOS_ENVIO, type EnvioResumen, type Formulario,
} from "@/lib/pqrs/tipos";
import { useRegistroUrl } from "@/hooks/useRegistroUrl";
import { inputClass, selectClass } from "../../agendaLogistica/inventario/components/formStyles";
import { botonSecundario, chipClass, etiquetaClass } from "../../agendaLogistica/rutas/components/ui";
import { FILTROS_INICIALES, useEnvios, type FiltroEstado } from "../hooks/usePqrs";
import { haceCuanto, resumenDeEnvio, sobreQuien } from "../utils";
import DetalleEnvio from "./DetalleEnvio";
import IconoPqrs from "./IconoPqrs";

export default function Bandeja({ formularios }: { formularios: Formulario[] }) {
  const { filtros, setFiltros, envios, conteo, limite, loading, error, recargar, reemplazar } =
    useEnvios();
  const [envioEnUrl, setEnvioEnUrl] = useRegistroUrl("envio");
  const seleccionado = envioEnUrl && Number.isInteger(Number(envioEnUrl)) ? Number(envioEnUrl) : null;
  const setSeleccionado = (id: number | null) => setEnvioEnUrl(id === null ? null : String(id));

  const hayFiltros = useMemo(
    () => JSON.stringify(filtros) !== JSON.stringify(FILTROS_INICIALES),
    [filtros]
  );

  const atajo = (estado: FiltroEstado, urgente = false) =>
    setFiltros((p) => ({ ...p, estado, urgente }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Contador
          tono="ambar"
          icono={<Sparkles className="h-5 w-5" />}
          etiqueta="Nuevos"
          valor={conteo.nuevo}
          nota="Sin revisar todavía"
          activo={filtros.estado === "nuevo" && !filtros.urgente}
          onClick={() => atajo("nuevo")}
        />
        <Contador
          tono="cielo"
          icono={<Inbox className="h-5 w-5" />}
          etiqueta="En revisión"
          valor={conteo.en_revision}
          nota="Ya se están atendiendo"
          activo={filtros.estado === "en_revision" && !filtros.urgente}
          onClick={() => atajo("en_revision")}
        />
        <Contador
          tono="rojo"
          icono={<AlertTriangle className="h-5 w-5" />}
          etiqueta="Urgentes abiertos"
          valor={conteo.urgentesAbiertos}
          nota={conteo.urgentesAbiertos ? "Marcados como urgentes" : "Ninguno pendiente"}
          activo={filtros.estado === "abiertos" && filtros.urgente}
          onClick={() => atajo("abiertos", true)}
        />
        <Contador
          tono="esmeralda"
          icono={<CheckCircle2 className="h-5 w-5" />}
          etiqueta="Resueltos"
          valor={conteo.resuelto}
          nota={`${conteo.archivado} cerrado${conteo.archivado === 1 ? "" : "s"} sin solución`}
          activo={filtros.estado === "resuelto" && !filtros.urgente}
          onClick={() => atajo("resuelto")}
        />
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div>
            <label className={etiquetaClass} htmlFor="pq-estado">Estado</label>
            <select
              id="pq-estado"
              value={filtros.estado}
              onChange={(e) => setFiltros((p) => ({ ...p, estado: e.target.value as FiltroEstado }))}
              className={selectClass}
            >
              <option value="abiertos">Abiertos</option>
              <option value="">Todos</option>
              {ESTADOS_ENVIO.map((s) => (
                <option key={s} value={s}>{ESTADO_ENVIO_UI[s].label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={etiquetaClass} htmlFor="pq-tipo">Motivo</label>
            <select
              id="pq-tipo"
              value={filtros.formulario}
              onChange={(e) => setFiltros((p) => ({ ...p, formulario: e.target.value }))}
              className={selectClass}
            >
              <option value="">Todos</option>
              {formularios.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nombre}{f.activo ? "" : " (inactivo)"}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={etiquetaClass} htmlFor="pq-desde">Desde</label>
            <input
              id="pq-desde"
              type="date"
              value={filtros.desde}
              onChange={(e) => setFiltros((p) => ({ ...p, desde: e.target.value }))}
              className={inputClass}
            />
          </div>
          <div>
            <label className={etiquetaClass} htmlFor="pq-hasta">Hasta</label>
            <input
              id="pq-hasta"
              type="date"
              value={filtros.hasta}
              onChange={(e) => setFiltros((p) => ({ ...p, hasta: e.target.value }))}
              className={inputClass}
            />
          </div>
          <div className="lg:col-span-2">
            <label className={etiquetaClass} htmlFor="pq-q">Buscar</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                id="pq-q"
                type="text"
                value={filtros.q}
                onChange={(e) => setFiltros((p) => ({ ...p, q: e.target.value }))}
                className={inputClass + " pl-8"}
                placeholder="Código, nombre o texto"
              />
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-foreground cursor-pointer select-none pointer-coarse:min-h-11">
            <input
              type="checkbox"
              checked={filtros.urgente}
              onChange={(e) => setFiltros((p) => ({ ...p, urgente: e.target.checked }))}
              className="h-4 w-4 rounded border-input accent-primary cursor-pointer"
            />
            Solo urgentes
          </label>
          <div className="flex items-center gap-4">
            {hayFiltros && (
              <button
                type="button"
                onClick={() => setFiltros(FILTROS_INICIALES)}
                className="text-sm font-medium text-primary hover:underline cursor-pointer pointer-coarse:min-h-11"
              >
                Quitar filtros
              </button>
            )}
            <button type="button" onClick={recargar} disabled={loading} className={`${botonSecundario} pointer-coarse:h-11`}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-200">
          {error}
        </div>
      ) : loading && envios.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
          <p className="text-sm text-muted-foreground">Cargando envíos…</p>
        </div>
      ) : envios.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-12 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-muted grid place-items-center text-muted-foreground mb-3">
            <Inbox className="h-5 w-5" />
          </div>
          <p className="text-base font-medium text-foreground">
            {hayFiltros ? "Nada coincide con estos filtros" : "No hay envíos abiertos"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {hayFiltros
              ? "Cambia los filtros de arriba para ver otros envíos."
              : "Cuando un prestador envíe una queja, sugerencia o felicitación, aparecerá aquí."}
          </p>
        </div>
      ) : (
        <div className="@container">
          <div className="grid gap-5 @min-[56rem]:grid-cols-[minmax(20rem,2fr)_minmax(0,3fr)] items-start">
            <div className={seleccionado !== null ? "hidden @min-[56rem]:block" : ""}>
              <p className="mb-2 px-1 text-[13px] text-muted-foreground">
                {envios.length === limite
                  ? `Mostrando los ${limite} más recientes. Usa los filtros para acotar.`
                  : `${envios.length} envío${envios.length === 1 ? "" : "s"}`}
              </p>
              <ul className="space-y-2.5">
                {envios.map((envio) => (
                  <FilaEnvio
                    key={envio.id}
                    envio={envio}
                    activo={envio.id === seleccionado}
                    onClick={() => setSeleccionado(envio.id)}
                  />
                ))}
              </ul>
            </div>

            <div className={seleccionado === null ? "hidden @min-[56rem]:block" : ""}>
              {seleccionado === null ? (
                <div className="sticky top-6 rounded-xl border border-dashed border-border bg-muted/20 p-10 text-center cajon:top-22">
                  <MessagesSquare className="mx-auto h-6 w-6 text-muted-foreground mb-2" />
                  <p className="text-sm font-medium text-foreground">Selecciona un envío</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Verás lo que escribió la persona, podrás cambiar el estado, responderle y dejar notas internas.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setSeleccionado(null)}
                    className="@min-[56rem]:hidden inline-flex items-center gap-1.5 text-sm font-medium text-primary cursor-pointer pointer-coarse:min-h-11"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Volver a la bandeja
                  </button>
                  <DetalleEnvio
                    key={seleccionado}
                    id={seleccionado}
                    onCambio={(envio) => {
                      reemplazar(envio);
                      recargar();
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FilaEnvio({ envio, activo, onClick }: { envio: EnvioResumen; activo: boolean; onClick: () => void }) {
  const color = COLOR_FORMULARIO_UI[envio.formularioColor];
  const estado = ESTADO_ENVIO_UI[envio.estado];
  const sobre = sobreQuien(envio);
  const resumen = resumenDeEnvio(envio);

  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-current={activo ? "true" : undefined}
        className={`w-full text-left rounded-xl border border-l-4 ${color.borde} bg-card px-4 py-3.5 shadow-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
          activo ? "border-foreground/25 ring-1 ring-foreground/10 bg-muted/40" : "border-border hover:bg-muted/40"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className={`${chipClass} ${color.chip}`}>
              <IconoPqrs nombre={envio.formularioIcono} className="h-3.5 w-3.5" />
              {envio.formularioNombre}
            </span>
            {envio.urgente && (
              <span className={`${chipClass} bg-red-500/10 text-red-700 dark:text-red-300 ring-red-400/40`}>
                <AlertTriangle className="h-3.5 w-3.5" />
                Urgente
              </span>
            )}
          </div>
          <span className={`${chipClass} whitespace-nowrap ${estado.clase}`}>{estado.label}</span>
        </div>

        {sobre && sobre !== resumen && (
          <p className="mt-2 text-sm font-medium text-foreground truncate">{sobre}</p>
        )}
        <p className="mt-1 text-sm text-muted-foreground line-clamp-2 break-words">{resumen}</p>

        <div className="mt-2.5 flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {envio.anonimo ? (
              <>
                <EyeOff className="h-3.5 w-3.5 flex-shrink-0" />
                Anónimo
              </>
            ) : (
              <>
                <UserRound className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="truncate">{envio.contactoNombre || envio.contactoEmail || "Prestador"}</span>
              </>
            )}
          </span>
          <span className="flex-shrink-0 whitespace-nowrap">
            <span className="font-mono">{envio.codigo}</span> · {haceCuanto(envio.createdAt)}
          </span>
        </div>
      </button>
    </li>
  );
}

const TONOS = {
  ambar: { caja: "bg-amber-500/10 text-amber-700 dark:text-amber-300", valor: "text-amber-700 dark:text-amber-300" },
  cielo: { caja: "bg-sky-500/10 text-sky-700 dark:text-sky-300", valor: "text-sky-700 dark:text-sky-300" },
  rojo: { caja: "bg-red-500/10 text-red-700 dark:text-red-300", valor: "text-red-700 dark:text-red-300" },
  esmeralda: {
    caja: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    valor: "text-emerald-700 dark:text-emerald-300",
  },
} as const;

function Contador({
  tono, icono, etiqueta, valor, nota, activo, onClick,
}: {
  tono: keyof typeof TONOS;
  icono: React.ReactNode;
  etiqueta: string;
  valor: number;
  nota: string;
  activo: boolean;
  onClick: () => void;
}) {
  const t = TONOS[tono];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`flex flex-col text-left rounded-xl border bg-card p-4 transition-shadow hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
        activo ? "border-foreground/30 ring-1 ring-foreground/10" : "border-border"
      }`}
    >
      <div className="flex w-full items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{etiqueta}</p>
          <p className={`mt-1 text-3xl font-bold leading-none tracking-tight tabular-nums ${t.valor}`}>{valor}</p>
          <p className="mt-2 text-[13px] text-muted-foreground">{nota}</p>
        </div>
        <div className={`h-10 w-10 rounded-xl grid place-items-center flex-shrink-0 ${t.caja}`}>{icono}</div>
      </div>
    </button>
  );
}
