"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, Check, CircleCheck, ExternalLink, Link2, MapIcon, MapPin, Pencil, Undo2,
} from "lucide-react";
import locations from "@/data/colombia-locations.json";
import { direccionCompleta, enlaceGoogleMaps, normalizarMapaUrl } from "@/lib/rutas";
import type { ParadaInput } from "../types";
import { formatearHora } from "../types";
import { inputClass } from "../../inventario/components/formStyles";
import { botonSecundarioCompacto, botonTexto, campoTactil, chipClass, etiquetaClass } from "./ui";

export type CambioDireccion = Partial<
  Pick<ParadaInput, "direccion" | "barrio" | "municipio" | "mapa_url" | "direccion_confirmada">
>;

export interface ConfirmacionGuardada {
  direccion: string | null;
  barrio: string | null;
  municipio: string | null;
  mapa_url: string | null;
  at: string;
  por: string | null;
}

const MUNICIPIOS = [...new Set(locations.flatMap((d) => d.cities))].sort((a, b) => a.localeCompare(b, "es"));

const botonConfirmar =
  "inline-flex items-center justify-center gap-1.5 h-9 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-emerald-500/40";

export function EnlaceGoogleMaps({
  href, children = "Ver en Google Maps", className = botonSecundarioCompacto,
}: {
  href: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      <MapIcon className="h-4 w-4 flex-shrink-0" />
      {children}
      <ExternalLink className="h-3.5 w-3.5 flex-shrink-0 opacity-70" aria-hidden />
      <span className="sr-only">(se abre en otra pestaña)</span>
    </a>
  );
}

export function useConfirmacionCalendario(cot: string, activo = true) {
  const [enCalendario, setEnCalendario] = useState<{ por: string | null; at: string | null } | null>(null);
  useEffect(() => {
    setEnCalendario(null);
    if (!activo) return;
    let ignorar = false;
    fetch(`/api/candelario/servicio/ubicacion?cot=${encodeURIComponent(cot)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const d = j?.data;
        if (!ignorar && (d?.fuente === "confirmada" || d?.fuente === "vinculada")) {
          setEnCalendario({ por: d.actualizadaPor ?? null, at: d.actualizadaAt ?? null });
        }
      })
      .catch(() => {});
    return () => {
      ignorar = true;
    };
  }, [cot, activo]);
  return enCalendario;
}

const textoCalendario = (c: { por: string | null; at: string | null }) =>
  `Confirmada en el calendario${c.por ? ` por ${c.por}` : ""}${c.at ? ` · ${formatearHora(c.at)}` : ""}`;

export function ConfirmadaEnCalendario({
  cot, className, children = null,
}: {
  cot: string;
  className: string;
  children?: React.ReactNode;
}) {
  const enCalendario = useConfirmacionCalendario(cot);
  if (!enCalendario) return <>{children}</>;
  return (
    <span className={className}>
      <CircleCheck className="h-3.5 w-3.5 flex-shrink-0" />
      {textoCalendario(enCalendario)}
    </span>
  );
}

function quien(por: string | null): string {
  return (por ?? "").replace(/^logistica:/, "");
}

export default function DireccionParada({
  parada, guardada, onCambio, onEditando, onConfirmadaEnCalendario,
}: {
  parada: ParadaInput;
  guardada?: ConfirmacionGuardada | null;
  onCambio: (cambio: CambioDireccion) => void;
  onEditando?: (editando: boolean) => void;
  onConfirmadaEnCalendario?: (confirmada: boolean) => void;
}) {
  const id = useId();
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState({ direccion: "", barrio: "", municipio: "", mapa: "" });
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null);

  const avisarRef = useRef(onEditando);
  avisarRef.current = onEditando;
  useEffect(() => {
    if (!editando) return;
    avisarRef.current?.(true);
    return () => avisarRef.current?.(false);
  }, [editando]);

  const texto = direccionCompleta(parada);
  const hayDireccion = !!texto || !!parada.mapa_url;
  const confirmada = !!parada.direccion_confirmada && hayDireccion;
  const enCalendario = useConfirmacionCalendario(parada.cot_id, parada.clase === "servicio");
  const porCalendario = !confirmada && !!enCalendario && hayDireccion;
  const verde = confirmada || porCalendario;

  const avisarCalendarioRef = useRef(onConfirmadaEnCalendario);
  avisarCalendarioRef.current = onConfirmadaEnCalendario;
  useEffect(() => {
    avisarCalendarioRef.current?.(porCalendario);
  }, [porCalendario]);
  const enlace = enlaceGoogleMaps(parada);

  const detalleGuardado =
    confirmada &&
    guardada &&
    guardada.direccion === parada.direccion &&
    guardada.barrio === parada.barrio &&
    guardada.municipio === parada.municipio &&
    guardada.mapa_url === (parada.mapa_url ?? null)
      ? `Confirmada${guardada.por ? ` por ${quien(guardada.por)}` : ""} · ${formatearHora(guardada.at)}`
      : null;

  const mapaBorrador = normalizarMapaUrl(borrador.mapa);
  const enlaceBorrador = useMemo(
    () =>
      enlaceGoogleMaps({
        direccion: borrador.direccion.trim() || null,
        barrio: borrador.barrio.trim() || null,
        municipio: borrador.municipio.trim() || null,
        mapa_url: mapaBorrador || null,
      }),
    [borrador, mapaBorrador]
  );

  const empezarEdicion = () => {
    setBorrador({
      direccion: parada.direccion ?? "",
      barrio: parada.barrio ?? "",
      municipio: parada.municipio ?? "",
      mapa: parada.mapa_url ?? "",
    });
    setErrorEdicion(null);
    setEditando(true);
  };

  const guardar = () => {
    if (mapaBorrador === false) {
      setErrorEdicion('Ese enlace no es de Google Maps. En Google Maps toca "Compartir" y copia el enlace, o pega las coordenadas.');
      return;
    }
    const cambio = {
      direccion: borrador.direccion.trim().slice(0, 500) || null,
      barrio: borrador.barrio.trim().slice(0, 120) || null,
      municipio: borrador.municipio.trim().slice(0, 120) || null,
      mapa_url: mapaBorrador,
    };
    if (!direccionCompleta(cambio) && !cambio.mapa_url) {
      setErrorEdicion("Escribe la dirección o pega la ubicación de Google Maps.");
      return;
    }
    onCambio({ ...cambio, direccion_confirmada: true });
    setEditando(false);
  };

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      guardar();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setEditando(false);
    }
  };

  if (editando) {
    return (
      <div
        className="mt-3 rounded-lg border-2 border-primary/40 bg-background px-4 py-3.5 space-y-3"
        onKeyDown={alTeclear}
      >
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3">
          <div>
            <label className={etiquetaClass} htmlFor={`${id}-direccion`}>Dirección</label>
            <input
              id={`${id}-direccion`}
              type="text"
              value={borrador.direccion}
              onChange={(e) => setBorrador((b) => ({ ...b, direccion: e.target.value }))}
              className={`${inputClass} ${campoTactil}`}
              placeholder="Ej.: Cra 7 # 72-41, salón comunal"
              maxLength={500}
              autoFocus
            />
          </div>
          <div>
            <label className={etiquetaClass} htmlFor={`${id}-barrio`}>Barrio</label>
            <input
              id={`${id}-barrio`}
              type="text"
              value={borrador.barrio}
              onChange={(e) => setBorrador((b) => ({ ...b, barrio: e.target.value }))}
              className={`${inputClass} ${campoTactil}`}
              maxLength={120}
            />
          </div>
          <div>
            <label className={etiquetaClass} htmlFor={`${id}-municipio`}>Municipio</label>
            <input
              id={`${id}-municipio`}
              type="text"
              list={`${id}-municipios`}
              value={borrador.municipio}
              onChange={(e) => setBorrador((b) => ({ ...b, municipio: e.target.value }))}
              className={`${inputClass} ${campoTactil}`}
              maxLength={120}
            />
            <datalist id={`${id}-municipios`}>
              {MUNICIPIOS.map((m) => <option key={m} value={m} />)}
            </datalist>
          </div>
        </div>

        <div>
          <label className={etiquetaClass} htmlFor={`${id}-mapa`}>
            Ubicación en Google Maps <span className="font-normal text-muted-foreground">(opcional)</span>
          </label>
          <input
            id={`${id}-mapa`}
            type="text"
            inputMode="url"
            value={borrador.mapa}
            onChange={(e) => {
              setBorrador((b) => ({ ...b, mapa: e.target.value }));
              setErrorEdicion(null);
            }}
            className={`${inputClass} ${campoTactil}`}
            placeholder="https://maps.app.goo.gl/…  o  4.6486, -74.0628"
            maxLength={2000}
            aria-invalid={mapaBorrador === false && !!borrador.mapa.trim()}
            aria-describedby={`${id}-mapa-ayuda`}
          />
          <p id={`${id}-mapa-ayuda`} className="mt-1 text-[13px] text-muted-foreground">
            Busca el sitio en Google Maps, toca <strong className="font-medium text-foreground">Compartir</strong> y pega
            aquí el enlace. Así el conductor llega al punto exacto.
          </p>
        </div>

        {errorEdicion && (
          <p className="flex items-start gap-1.5 text-sm font-medium text-red-600 dark:text-red-400" role="alert">
            <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            {errorEdicion}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {enlaceBorrador ? <EnlaceGoogleMaps href={enlaceBorrador}>Probar en Google Maps</EnlaceGoogleMaps> : <span />}
          <div className="flex items-center gap-2 max-sm:w-full max-sm:*:h-11 max-sm:*:flex-1">
            <button type="button" onClick={() => setEditando(false)} className={botonTexto}>
              Cancelar
            </button>
            <button type="button" onClick={guardar} className={botonConfirmar}>
              <Check className="h-4 w-4" />
              Guardar y confirmar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`mt-3 rounded-lg border px-4 py-3 ${
        verde
          ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/20"
          : "border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <p className="flex items-start gap-2 min-w-0 text-sm">
          <MapPin className="h-4 w-4 flex-shrink-0 mt-0.5 text-muted-foreground" />
          <span className={`break-words ${texto ? "font-medium text-foreground" : "text-muted-foreground"}`}>
            {texto || (parada.mapa_url ? "Solo la ubicación en Google Maps" : "Sin dirección registrada")}
          </span>
        </p>
        {verde ? (
          <span className={`${chipClass} bg-emerald-600 text-white ring-emerald-600`}>
            <CircleCheck className="h-3.5 w-3.5" />
            Dirección confirmada
          </span>
        ) : (
          <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40`}>
            <AlertTriangle className="h-3.5 w-3.5" />
            {hayDireccion ? "Sin confirmar" : "Falta la dirección"}
          </span>
        )}
      </div>

      {(parada.mapa_url || detalleGuardado || porCalendario) && (
        <div className="mt-1 pl-6 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-muted-foreground max-sm:pl-0">
          {parada.mapa_url && (
            <span className="inline-flex items-center gap-1.5">
              <Link2 className="h-3.5 w-3.5 flex-shrink-0" />
              Ubicación exacta vinculada en Google Maps
            </span>
          )}
          {detalleGuardado && <span>{detalleGuardado}</span>}
          {porCalendario && enCalendario && <span>{textoCalendario(enCalendario)}</span>}
        </div>
      )}

      <div className="mt-2.5 pl-6 flex flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-1 max-sm:pl-0 max-sm:*:h-11">
        {!verde && hayDireccion && (
          <button type="button" onClick={() => onCambio({ direccion_confirmada: true })} className={botonConfirmar}>
            <Check className="h-4 w-4" />
            Confirmar dirección
          </button>
        )}
        <button type="button" onClick={empezarEdicion} className={botonSecundarioCompacto}>
          <Pencil className="h-4 w-4" />
          {hayDireccion ? "Cambiar dirección" : "Agregar dirección"}
        </button>
        {enlace && <EnlaceGoogleMaps href={enlace} />}
        {confirmada && (
          <button type="button" onClick={() => onCambio({ direccion_confirmada: false })} className={botonTexto}>
            <Undo2 className="h-4 w-4" />
            Quitar confirmación
          </button>
        )}
      </div>
    </div>
  );
}
