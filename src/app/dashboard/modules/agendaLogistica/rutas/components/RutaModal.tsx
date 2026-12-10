"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X, Route as RouteIcon, Save, Loader2, Trash2, Check, Plus, Mail, MailPlus,
  CalendarDays, MapPin, Search, UserRound, UserPlus, Truck, AlertTriangle, Info,
} from "lucide-react";
import type { Conductor, ParadaInput, Ruta, TipoParada } from "../types";
import {
  faseAplica, formatearDiaLargo, diasDelRango, hoyISO, nombreDeParada, nuevaClaveDiligencia, paradaConRegistro,
  resumenParadas,
} from "../types";
import { useEventosDelRango } from "../hooks/useRutas";
import { useCobertura, type CoberturaServicio } from "../hooks/useSeguimiento";
import {
  inputClass, selectClass, textareaClass,
} from "../../inventario/components/formStyles";
import { botonPrimario, botonSecundarioCompacto, botonTexto, campoTactil, chipClass, etiquetaClass } from "./ui";
import DireccionParada, { type CambioDireccion, type ConfirmacionGuardada } from "./DireccionParada";
import NuevoConductorModal from "./NuevoConductorModal";

export interface PreseleccionRuta {
  fechaInicio: string;
  fechaFin: string | null;
  paradas: ParadaInput[];
}

interface RutaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (payload: any, id?: number) => Promise<void>;
  ruta?: Ruta | null;
  preseleccion?: PreseleccionRuta | null;
  conductores: Conductor[];
  conductoresLoading: boolean;
  onConductorCreado: (conductor: Conductor) => void;
}

export function tipoSugerido(c: CoberturaServicio | undefined, yaEmpezo = false): TipoParada {
  const entrega = !!c?.entrega.length;
  const recogida = !!c?.recogida.length;
  if (entrega && !recogida) return "recogida";
  if (!entrega && !recogida && yaEmpezo) return "recogida";
  return "entrega";
}

function diligenciaEnBlanco(): ParadaInput {
  return {
    cot_id: nuevaClaveDiligencia(),
    clase: "diligencia",
    descripcion: null,
    contacto: null,
    cliente: null,
    lugar: null,
    direccion: null,
    municipio: null,
    barrio: null,
    instrucciones: null,
    tipo: "entrega",
    mapa_url: null,
    direccion_confirmada: false,
  };
}

const botonFase =
  "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed max-sm:min-h-11";

function SelectorTipo({
  tipo, nombre, permitido, onCambio,
}: {
  tipo: TipoParada;
  nombre: string;
  permitido: (tipo: TipoParada) => boolean;
  onCambio: (tipo: TipoParada) => void;
}) {
  const entrega = faseAplica(tipo, "entrega");
  const conRecogida = tipo === "entrega_recogida";
  const opciones: { tipo: TipoParada; label: string; activo: boolean }[] = [
    { tipo: conRecogida ? "entrega_recogida" : "entrega", label: "Entregar", activo: entrega },
    { tipo: "recogida", label: "Recoger", activo: !entrega },
  ];
  const alternarRecogida: TipoParada = conRecogida ? "entrega" : "entrega_recogida";

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-1">
      <div
        role="radiogroup"
        aria-label={`Qué hace la ruta en ${nombre}`}
        className="inline-flex rounded-lg border border-border bg-muted p-1 gap-1 max-sm:grid max-sm:grid-cols-2"
      >
        {opciones.map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={o.activo}
            disabled={!o.activo && !permitido(o.tipo)}
            onClick={() => onCambio(o.tipo)}
            title={!o.activo && !permitido(o.tipo) ? "Esa opción dejaría por fuera algo ya registrado" : undefined}
            className={`${botonFase} ${
              o.activo ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {o.activo && <Check className="h-3.5 w-3.5" />}
            {o.label}
          </button>
        ))}
      </div>
      {entrega && (
        <button
          type="button"
          aria-pressed={conRecogida}
          disabled={!permitido(alternarRecogida)}
          onClick={() => onCambio(alternarRecogida)}
          title={
            !permitido(alternarRecogida)
              ? "La recogida ya está registrada: no se puede quitar"
              : conRecogida
                ? "Quitar la recogida: esta ruta solo entrega"
                : "Si en el mismo viaje también recoge"
          }
          className={`${botonFase} border ${
            conRecogida
              ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15"
              : "border-dashed border-border text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          {conRecogida ? (
            <>
              <Check className="h-3.5 w-3.5" />
              También recoge
              <X className="h-3.5 w-3.5 opacity-70" aria-hidden />
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Agregar recogida
            </>
          )}
        </button>
      )}
    </div>
  );
}

function describirCobertura(c: CoberturaServicio | undefined): string[] {
  if (!c) return [];
  const out: string[] = [];
  const nombres = (lista: CoberturaServicio["entrega"]) =>
    lista.map((f) => `${f.codigo ?? `#${f.ruta_id}`}${f.conductor_nombre ? ` (${f.conductor_nombre.split(" ")[0]})` : ""}`).join(", ");
  if (c.entrega.length) out.push(`Entrega en ${nombres(c.entrega)}`);
  if (c.recogida.length) out.push(`Recogida en ${nombres(c.recogida)}`);
  return out;
}

function Paso({ numero, titulo, ayuda, children }: {
  numero: number;
  titulo: string;
  ayuda?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex items-start gap-3">
        <span
          className="h-7 w-7 rounded-full bg-primary text-primary-foreground grid place-items-center text-[13px] font-semibold flex-shrink-0"
          aria-hidden
        >
          {numero}
        </span>
        <div>
          <h3 className="text-base font-semibold text-foreground">{titulo}</h3>
          {ayuda && <p className="text-sm text-muted-foreground">{ayuda}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

export default function RutaModal({
  isOpen, onClose, onSave, ruta, preseleccion, conductores, conductoresLoading, onConductorCreado,
}: RutaModalProps) {
  const isEdit = !!ruta;

  const [fechaInicio, setFechaInicio] = useState(hoyISO());
  const [fechaFin, setFechaFin] = useState(hoyISO());
  const [conductorId, setConductorId] = useState("");
  const [vehiculo, setVehiculo] = useState("");
  const [instrucciones, setInstrucciones] = useState("");
  const [seleccionados, setSeleccionados] = useState<ParadaInput[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [buscarAgenda, setBuscarAgenda] = useState("");
  const [editandoDireccion, setEditandoDireccion] = useState<string[]>([]);
  const [nuevoConductorAbierto, setNuevoConductorAbierto] = useState(false);
  const [diligenciaNueva, setDiligenciaNueva] = useState<string | null>(null);
  const [marcarFaltantes, setMarcarFaltantes] = useState(false);
  const [confirmadasEnCalendario, setConfirmadasEnCalendario] = useState<Set<string>>(() => new Set());

  const VENTANA_ABIERTA_DIAS = 30;
  const hastaConsulta = useMemo(() => {
    if (fechaFin) return fechaFin;
    if (!fechaInicio) return null;
    const d = new Date(`${fechaInicio}T12:00:00`);
    d.setDate(d.getDate() + VENTANA_ABIERTA_DIAS);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }, [fechaInicio, fechaFin]);

  const { eventos, loading: eventosLoading, error: eventosError } = useEventosDelRango(
    isOpen ? fechaInicio : null,
    isOpen ? hastaConsulta : null
  );

  const cotsVisibles = useMemo(
    () =>
      isOpen
        ? [
            ...eventos.map((e) => e.cot),
            ...seleccionados.filter((p) => p.clase !== "diligencia").map((p) => p.cot_id),
          ]
        : [],
    [isOpen, eventos, seleccionados]
  );
  const { cobertura } = useCobertura(cotsVisibles, ruta?.id ?? null);

  const registradas = useMemo(() => {
    const mapa = new Map<string, { entrega: boolean; recogida: boolean; tipo: TipoParada }>();
    for (const p of ruta?.paradas ?? []) {
      if (!paradaConRegistro(p)) continue;
      mapa.set(p.cot_id, {
        entrega: p.entrega.estado !== "pendiente",
        recogida: p.recogida.estado !== "pendiente",
        tipo: p.tipo,
      });
    }
    return mapa;
  }, [ruta]);

  const confirmacionesGuardadas = useMemo(() => {
    const mapa = new Map<string, ConfirmacionGuardada>();
    for (const p of ruta?.paradas ?? []) {
      if (!p.direccion_confirmada_at) continue;
      mapa.set(p.cot_id, {
        direccion: p.direccion,
        barrio: p.barrio,
        municipio: p.municipio,
        mapa_url: p.mapa_url,
        at: p.direccion_confirmada_at,
        por: p.direccion_confirmada_por,
      });
    }
    return mapa;
  }, [ruta]);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setSaving(false);
    setBuscarAgenda("");
    setNuevoConductorAbierto(false);
    setDiligenciaNueva(null);
    setMarcarFaltantes(false);
    if (ruta) {
      setFechaInicio(ruta.fecha_inicio);
      setFechaFin(ruta.fecha_fin ?? "");
      setConductorId(ruta.conductor_contact_id);
      setVehiculo(ruta.vehiculo ?? "");
      setInstrucciones(ruta.instrucciones ?? "");
      setSeleccionados(
        ruta.paradas.map((p) => ({
          cot_id: p.cot_id,
          clase: p.clase,
          descripcion: p.descripcion,
          contacto: p.contacto,
          cliente: p.cliente,
          lugar: p.lugar,
          direccion: p.direccion,
          municipio: p.municipio,
          barrio: p.barrio,
          instrucciones: p.instrucciones,
          tipo: p.tipo,
          mapa_url: p.mapa_url,
          direccion_confirmada: !!p.direccion_confirmada_at,
        }))
      );
    } else if (preseleccion) {
      setFechaInicio(preseleccion.fechaInicio);
      setFechaFin(preseleccion.fechaFin ?? "");
      setConductorId("");
      setVehiculo("");
      setInstrucciones("");
      setSeleccionados(preseleccion.paradas);
    } else {
      setFechaInicio(hoyISO());
      setFechaFin(hoyISO());
      setConductorId("");
      setVehiculo("");
      setInstrucciones("");
      setSeleccionados([]);
    }
  }, [isOpen, ruta?.id, preseleccion]);

  const cambiarInicio = (v: string) => {
    setFechaInicio(v);
    if (v && fechaFin && v > fechaFin) setFechaFin(v);
  };

  const cotsElegidas = useMemo(
    () => new Set(seleccionados.map((p) => p.cot_id)),
    [seleccionados]
  );

  const eventosFiltrados = useMemo(() => {
    const q = buscarAgenda.trim().toLowerCase();
    if (!q) return eventos;
    return eventos.filter((e) =>
      [e.cot, e.titulo, e.empresa, e.direccion].some((v) => (v || "").toLowerCase().includes(q))
    );
  }, [eventos, buscarAgenda]);

  const porDia = useMemo(() => {
    const mapa = new Map<string, typeof eventosFiltrados>();
    for (const ev of eventosFiltrados) {
      const dia = ev.dia || "sin-fecha";
      const lista = mapa.get(dia) ?? [];
      lista.push(ev);
      mapa.set(dia, lista);
    }
    return [...mapa.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [eventosFiltrados]);

  const pendientesConConductor = useMemo(
    () => eventos.filter((e) => e.conductoresPedidos > 0 && !cotsElegidas.has(e.cot)).length,
    [eventos, cotsElegidas]
  );

  const sinConfirmar = seleccionados.filter(
    (p) => !p.direccion_confirmada && !confirmadasEnCalendario.has(p.cot_id)
  ).length;

  if (!isOpen) return null;

  const alternarServicio = (cot: string) => {
    const ev = eventos.find((e) => e.cot === cot);
    if (!ev) return;
    if (registradas.has(cot)) return;
    setSeleccionados((prev) => {
      if (prev.some((p) => p.cot_id === cot)) return prev.filter((p) => p.cot_id !== cot);
      return [
        ...prev,
        {
          cot_id: ev.cot,
          clase: "servicio",
          descripcion: null,
          contacto: null,
          cliente: ev.empresa,
          lugar: ev.empresa,
          direccion: ev.direccion,
          municipio: null,
          barrio: null,
          instrucciones: null,
          tipo: tipoSugerido(cobertura[ev.cot], !!ev.dia && !!fechaInicio && ev.dia < fechaInicio),
          mapa_url: null,
          direccion_confirmada: false,
        },
      ];
    });
  };

  const quitarParada = (cot: string) => {
    if (registradas.has(cot)) return;
    setSeleccionados((prev) => prev.filter((p) => p.cot_id !== cot));
  };

  const agregarDiligencia = () => {
    const nueva = diligenciaEnBlanco();
    setDiligenciaNueva(nueva.cot_id);
    setSeleccionados((prev) => [...prev, nueva]);
  };

  const cambiarDiligencia = (cot: string, cambio: Partial<Pick<ParadaInput, "descripcion" | "lugar" | "contacto">>) =>
    setSeleccionados((prev) => prev.map((p) => (p.cot_id === cot ? { ...p, ...cambio } : p)));

  const cambiarTipo = (cot: string, tipo: TipoParada) =>
    setSeleccionados((prev) => prev.map((p) => (p.cot_id === cot ? { ...p, tipo } : p)));

  const tipoPermitido = (cot: string, tipo: TipoParada) => {
    const hecho = registradas.get(cot);
    if (!hecho) return true;
    if (faseAplica(tipo, "entrega") && !faseAplica(hecho.tipo, "entrega") && hecho.recogida) return false;
    return (!hecho.entrega || faseAplica(tipo, "entrega")) && (!hecho.recogida || faseAplica(tipo, "recogida"));
  };

  const cambiarInstruccion = (cot: string, valor: string) =>
    setSeleccionados((prev) =>
      prev.map((p) => (p.cot_id === cot ? { ...p, instrucciones: valor || null } : p))
    );

  const cambiarDireccion = (cot: string, cambio: CambioDireccion) =>
    setSeleccionados((prev) => prev.map((p) => (p.cot_id === cot ? { ...p, ...cambio } : p)));

  const marcarEdicionDireccion = (cot: string, editando: boolean) =>
    setEditandoDireccion((prev) =>
      editando ? (prev.includes(cot) ? prev : [...prev, cot]) : prev.filter((c) => c !== cot)
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!conductorId) return setFormError("Selecciona el conductor de la ruta");
    if (!fechaInicio) return setFormError("Define desde cuándo va la ruta");
    if (fechaFin && fechaInicio > fechaFin) {
      return setFormError("La fecha inicial no puede ser posterior a la final");
    }
    if (seleccionados.length === 0) return setFormError("Agrega al menos un servicio o una diligencia");
    if (seleccionados.some((p) => p.clase === "diligencia" && !p.descripcion?.trim())) {
      setMarcarFaltantes(true);
      return setFormError("Cuenta en cada diligencia qué hay que hacer");
    }
    if (editandoDireccion.length > 0) {
      const nombres = editandoDireccion.map((cot) => {
        const p = seleccionados.find((s) => s.cot_id === cot);
        return p?.clase === "diligencia" ? nombreDeParada(p) : cot;
      });
      return setFormError(
        `Guarda o cancela la dirección que estás cambiando (${nombres.join(", ")}) antes de guardar la ruta`
      );
    }

    setSaving(true);
    try {
      await onSave(
        {
          fecha_inicio: fechaInicio,
          fecha_fin: fechaFin || null,
          conductor_contact_id: conductorId,
          vehiculo: vehiculo.trim() || null,
          instrucciones: instrucciones.trim() || null,
          paradas: seleccionados,
        },
        ruta?.id
      );
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "No fue posible guardar la ruta");
    } finally {
      setSaving(false);
    }
  };

  const dias = diasDelRango(fechaInicio, fechaFin);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-5xl m-4 max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-200 max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:rounded-none max-sm:border-0">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border sticky top-0 bg-card rounded-t-xl z-10 max-sm:gap-3 max-sm:px-4 max-sm:py-3 max-sm:rounded-none">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/10 max-sm:hidden">
              <RouteIcon className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                {isEdit ? `Editar ruta ${ruta?.codigo ?? ""}`.trim() : "Nueva ruta"}
              </h2>
              <p className="text-sm text-muted-foreground max-sm:hidden">
                Elige el rango, el conductor y sus paradas: servicios de la agenda o diligencias de mensajería
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="inline-flex items-center gap-1.5 h-9 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-muted cursor-pointer max-sm:h-11"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
            Cerrar
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="px-6 py-6 space-y-8 max-sm:px-4 max-sm:py-5 max-sm:space-y-6">
            <section className="space-y-4">
              <Paso numero={1} titulo="Datos de la ruta" ayuda="Cuándo va, quién la hace y con qué vehículo." />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pl-10 max-sm:grid-cols-2 max-sm:gap-3 max-sm:pl-0">
                <div>
                  <label className={etiquetaClass} htmlFor="ruta-desde">
                    <CalendarDays className="inline h-4 w-4 mr-1 -mt-0.5 text-muted-foreground" />
                    Desde
                  </label>
                  <input
                    id="ruta-desde"
                    type="date"
                    value={fechaInicio}
                    onChange={(e) => cambiarInicio(e.target.value)}
                    className={`${inputClass} ${campoTactil}`}
                    required
                  />
                </div>

                <div>
                  <label className={etiquetaClass} htmlFor="ruta-hasta">
                    <CalendarDays className="inline h-4 w-4 mr-1 -mt-0.5 text-muted-foreground" />
                    Hasta <span className="font-normal text-muted-foreground">(opcional)</span>
                  </label>
                  <input
                    id="ruta-hasta"
                    type="date"
                    value={fechaFin}
                    min={fechaInicio || undefined}
                    onChange={(e) => setFechaFin(e.target.value)}
                    className={`${inputClass} ${campoTactil}`}
                  />
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    {!fechaFin ? "Vacía = ruta abierta, sin fecha de cierre" : dias > 1 ? `${dias} días` : "Un solo día"}
                  </p>
                </div>

                <div className="sm:col-span-2 max-sm:col-span-2">
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <label className="block text-sm font-medium text-foreground" htmlFor="ruta-conductor">
                      <UserRound className="inline h-4 w-4 mr-1 -mt-0.5 text-muted-foreground" />
                      Conductor
                    </label>
                    <button
                      type="button"
                      onClick={() => setNuevoConductorAbierto(true)}
                      disabled={saving}
                      className="inline-flex items-center gap-1 rounded text-sm font-medium text-primary hover:underline underline-offset-2 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:-my-3 max-sm:py-3"
                    >
                      <UserPlus className="h-4 w-4" />
                      Nuevo conductor
                    </button>
                  </div>
                  <select
                    id="ruta-conductor"
                    value={conductorId}
                    onChange={(e) => setConductorId(e.target.value)}
                    className={`${selectClass} ${campoTactil}`}
                    required
                    disabled={conductoresLoading}
                  >
                    <option value="">
                      {conductoresLoading ? "Cargando conductores…" : "Selecciona un conductor"}
                    </option>
                    {conductores.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                        {c.documento ? ` — ${c.documento}` : ""}
                      </option>
                    ))}
                  </select>
                  {!conductoresLoading && conductores.length === 0 && (
                    <p className="mt-1 text-[13px] text-amber-700 dark:text-amber-400">
                      No hay contactos con el rol Conductores. Crea uno con «Nuevo conductor» o asígnale el rol a
                      un contacto en Contactos Prestadores.
                    </p>
                  )}
                </div>

                <div className="max-sm:col-span-2">
                  <label className={etiquetaClass} htmlFor="ruta-vehiculo">
                    <Truck className="inline h-4 w-4 mr-1 -mt-0.5 text-muted-foreground" />
                    Vehículo o placa
                  </label>
                  <input
                    id="ruta-vehiculo"
                    type="text"
                    value={vehiculo}
                    onChange={(e) => setVehiculo(e.target.value)}
                    className={`${inputClass} ${campoTactil}`}
                    placeholder="Opcional"
                    maxLength={120}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 max-sm:col-span-2">
                  <label className={etiquetaClass} htmlFor="ruta-instrucciones">
                    Indicaciones para el conductor <span className="font-normal text-muted-foreground">(opcional)</span>
                  </label>
                  <textarea
                    id="ruta-instrucciones"
                    value={instrucciones}
                    onChange={(e) => setInstrucciones(e.target.value)}
                    className={`${textareaClass} max-sm:text-base`}
                    rows={2}
                    placeholder="Ej.: salir de bodega a las 7:00 a. m."
                  />
                </div>
              </div>
            </section>

            <div className="rounded-lg border border-sky-200 dark:border-sky-900/60 bg-sky-50 dark:bg-sky-950/30 px-4 py-3 flex items-start gap-3">
              <Info className="h-5 w-5 text-sky-600 dark:text-sky-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground/90">
                Por cada parada confirmas o corriges la dirección y eliges si el conductor entrega o recoge.
                Si en el mismo viaje hace las dos cosas, elige Entregar y agrégale la recogida. Para lo que no
                es de la agenda (llevar o traer documentos, paquetes…) agrega una diligencia: la ruta puede
                ser solo de mensajería. El conductor abre la dirección en Google Maps, ordena las paradas y
                registra cada entrega y recogida con fotos y firma desde su plataforma.
              </p>
            </div>

            <section className="space-y-3">
              <Paso
                numero={2}
                titulo={fechaFin ? "Elige los servicios del rango" : "Elige los servicios de los próximos 30 días"}
                ayuda="Un clic agrega el servicio a la ruta; otro clic lo quita. Si la ruta es solo de mensajería, pasa al paso 3."
              >
                {pendientesConConductor > 0 && (
                  <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40`}>
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {pendientesConConductor} piden conductor y no están en la ruta
                  </span>
                )}
              </Paso>

              <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3 ml-10 max-sm:ml-0 max-sm:p-3">
                {eventos.length > 3 && (
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type="text"
                      value={buscarAgenda}
                      onChange={(e) => setBuscarAgenda(e.target.value)}
                      className={`${inputClass} pl-8 ${campoTactil}`}
                      placeholder="Filtrar por cotización, cliente o dirección"
                      aria-label="Filtrar servicios"
                    />
                  </div>
                )}

                {eventosError ? (
                  <p className="text-sm text-red-600 dark:text-red-400">{eventosError}</p>
                ) : eventosLoading ? (
                  <p className="text-sm text-muted-foreground inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Buscando servicios del rango…
                  </p>
                ) : porDia.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {eventos.length === 0
                      ? fechaFin
                        ? "No hay servicios agendados en ese rango de fechas."
                        : "No hay servicios agendados en los próximos 30 días."
                      : "Ningún servicio coincide con el filtro."}
                  </p>
                ) : (
                  <div className="space-y-5 max-h-80 overflow-y-auto pr-1 max-sm:max-h-[55dvh]">
                    {porDia.map(([dia, lista]) => (
                      <div key={dia}>
                        <div className="mb-2 text-sm font-semibold text-foreground first-letter:uppercase">
                          {dia === "sin-fecha" ? "Sin fecha" : formatearDiaLargo(dia)}
                        </div>
                        <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                          {lista.map((ev) => {
                            const elegido = cotsElegidas.has(ev.cot);
                            return (
                              <li key={ev.cot}>
                                <button
                                  type="button"
                                  onClick={() => alternarServicio(ev.cot)}
                                  aria-pressed={elegido}
                                  className={`w-full text-left rounded-lg border-2 p-3 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                                    elegido
                                      ? "border-emerald-500 bg-emerald-500/5"
                                      : "border-border bg-card hover:border-primary/40 hover:bg-muted/40"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <div className="text-[15px] font-semibold text-foreground line-clamp-1 max-sm:line-clamp-2">
                                        {ev.empresa || ev.titulo}
                                      </div>
                                      <div className="font-mono text-[13px] text-muted-foreground">{ev.cot}</div>
                                    </div>
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[13px] font-medium flex-shrink-0 ${
                                        elegido
                                          ? "bg-emerald-600 text-white"
                                          : "border border-border text-muted-foreground"
                                      }`}
                                      aria-hidden
                                    >
                                      {elegido ? <><Check className="h-3.5 w-3.5" /> En la ruta</> : "Agregar"}
                                    </span>
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-1 line-clamp-1">
                                    {ev.direccion || "Sin dirección"}
                                  </div>
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {ev.conductoresPedidos > 0 && (
                                      <span className={`${chipClass} bg-sky-500/10 text-sky-800 dark:text-sky-300 ring-sky-400/30`}>
                                        <Truck className="h-3.5 w-3.5" />
                                        Pide {ev.conductoresPedidos} conductor{ev.conductoresPedidos > 1 ? "es" : ""}
                                      </span>
                                    )}
                                    {describirCobertura(cobertura[ev.cot]).map((txt) => (
                                      <span
                                        key={txt}
                                        className={`${chipClass} bg-violet-500/10 text-violet-800 dark:text-violet-300 ring-violet-400/30`}
                                      >
                                        {txt}
                                      </span>
                                    ))}
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="space-y-3">
              <Paso
                numero={3}
                titulo="Revisa las paradas"
                ayuda="Confirma o corrige la dirección y elige si el conductor entrega o recoge. Aquí también agregas las diligencias de mensajería."
              >
                <span className="flex flex-wrap items-center gap-2">
                  {seleccionados.length > 0 &&
                    (sinConfirmar > 0 ? (
                      <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40`}>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {sinConfirmar === 1 ? "1 dirección sin confirmar" : `${sinConfirmar} direcciones sin confirmar`}
                      </span>
                    ) : (
                      <span className={`${chipClass} bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40`}>
                        <Check className="h-3.5 w-3.5" />
                        Direcciones confirmadas
                      </span>
                    ))}
                  {seleccionados.length > 0 && (
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[13px] font-medium text-muted-foreground tabular-nums">
                      {resumenParadas(seleccionados)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={agregarDiligencia}
                    disabled={saving}
                    className={`${botonSecundarioCompacto} max-sm:h-11 max-sm:w-full`}
                  >
                    <MailPlus className="h-4 w-4" />
                    Agregar diligencia
                  </button>
                </span>
              </Paso>

              <div className="ml-10 max-sm:ml-0">
                {seleccionados.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center max-sm:p-6">
                    <div className="mx-auto h-10 w-10 rounded-full bg-muted grid place-items-center text-muted-foreground mb-2">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Marca en el paso 2 los servicios que le corresponden a este conductor o, si va de mensajero
                      (llevar o traer documentos, paquetes…), toca «Agregar diligencia».
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {seleccionados.map((p) => {
                      const conRegistro = registradas.has(p.cot_id);
                      const nombre = nombreDeParada(p);
                      const botonQuitar = (
                        <button
                          type="button"
                          onClick={() => quitarParada(p.cot_id)}
                          disabled={conRegistro}
                          title={conRegistro ? "Ya tiene entrega o recogida registrada: no se puede quitar" : "Quitar de la ruta"}
                          className="inline-flex items-center gap-1.5 h-9 rounded-lg px-2.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed max-sm:h-11"
                          aria-label={`Quitar ${p.clase === "diligencia" ? nombre : p.cot_id} de la ruta`}
                        >
                          <Trash2 className="h-4 w-4" />
                          Quitar
                        </button>
                      );
                      const selector = (
                        <SelectorTipo
                          tipo={p.tipo}
                          nombre={p.clase === "diligencia" ? nombre : p.cot_id}
                          permitido={(t) => tipoPermitido(p.cot_id, t)}
                          onCambio={(t) => cambiarTipo(p.cot_id, t)}
                        />
                      );
                      const direccion = (
                        <DireccionParada
                          parada={p}
                          guardada={confirmacionesGuardadas.get(p.cot_id) ?? null}
                          onCambio={(cambio) => cambiarDireccion(p.cot_id, cambio)}
                          onEditando={(editando) => marcarEdicionDireccion(p.cot_id, editando)}
                          onConfirmadaEnCalendario={(si) =>
                            setConfirmadasEnCalendario((prev) => {
                              if (prev.has(p.cot_id) === si) return prev;
                              const sig = new Set(prev);
                              if (si) sig.add(p.cot_id);
                              else sig.delete(p.cot_id);
                              return sig;
                            })
                          }
                        />
                      );

                      if (p.clase === "diligencia") {
                        const faltaQue = marcarFaltantes && !p.descripcion?.trim();
                        const id = `dil-${p.cot_id}`;
                        return (
                          <li
                            key={p.cot_id}
                            className="rounded-xl border border-primary/25 bg-primary/5 p-4 max-sm:p-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className={`${chipClass} bg-primary/10 text-primary ring-primary/20`}>
                                <Mail className="h-3.5 w-3.5" />
                                Diligencia
                              </span>
                              {botonQuitar}
                            </div>

                            <div className="mt-2">
                              <label className={etiquetaClass} htmlFor={`${id}-que`}>
                                ¿Qué hay que hacer?
                              </label>
                              <input
                                id={`${id}-que`}
                                type="text"
                                value={p.descripcion ?? ""}
                                onChange={(e) => cambiarDiligencia(p.cot_id, { descripcion: e.target.value || null })}
                                className={`${inputClass} ${campoTactil} aria-invalid:border-destructive aria-invalid:ring-destructive/20`}
                                placeholder="Ej.: Llevar el contrato firmado · Recoger el cheque"
                                maxLength={255}
                                autoFocus={diligenciaNueva === p.cot_id}
                                aria-invalid={faltaQue || undefined}
                                aria-describedby={faltaQue ? `${id}-falta` : undefined}
                              />
                              {faltaQue && (
                                <p id={`${id}-falta`} className="mt-1 text-[13px] font-medium text-red-600 dark:text-red-400">
                                  Escribe qué tiene que hacer el conductor.
                                </p>
                              )}
                            </div>

                            {selector}

                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className={etiquetaClass} htmlFor={`${id}-sitio`}>
                                  Sitio <span className="font-normal text-muted-foreground">(opcional)</span>
                                </label>
                                <input
                                  id={`${id}-sitio`}
                                  type="text"
                                  value={p.lugar ?? ""}
                                  onChange={(e) => cambiarDiligencia(p.cot_id, { lugar: e.target.value || null })}
                                  className={`${inputClass} ${campoTactil}`}
                                  placeholder="Ej.: Notaría 21, recepción"
                                  maxLength={255}
                                />
                              </div>
                              <div>
                                <label className={etiquetaClass} htmlFor={`${id}-contacto`}>
                                  A quién buscar <span className="font-normal text-muted-foreground">(opcional)</span>
                                </label>
                                <input
                                  id={`${id}-contacto`}
                                  type="text"
                                  value={p.contacto ?? ""}
                                  onChange={(e) => cambiarDiligencia(p.cot_id, { contacto: e.target.value || null })}
                                  className={`${inputClass} ${campoTactil}`}
                                  placeholder="Nombre y teléfono"
                                  maxLength={255}
                                />
                              </div>
                            </div>

                            {direccion}

                            <input
                              type="text"
                              value={p.instrucciones ?? ""}
                              onChange={(e) => cambiarInstruccion(p.cot_id, e.target.value)}
                              className={`${inputClass} mt-3 ${campoTactil}`}
                              placeholder="Indicaciones para esta diligencia (opcional)"
                              maxLength={2000}
                              aria-label={`Indicaciones para ${nombre}`}
                            />
                          </li>
                        );
                      }

                      const otras = describirCobertura(cobertura[p.cot_id]);
                      return (
                      <li key={p.cot_id} className="rounded-xl border border-border bg-card p-4 max-sm:p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2.5">
                              <span className="text-[15px] font-semibold text-foreground">{nombre}</span>
                              <span className="font-mono text-[13px] text-muted-foreground">{p.cot_id}</span>
                            </div>
                          </div>
                          {botonQuitar}
                        </div>

                        {direccion}

                        {selector}
                        {otras.length > 0 && (
                          <p className="mt-2 text-[13px] font-medium text-violet-800 dark:text-violet-300">
                            Otra ruta ya tiene: {otras.join(" y ")}
                          </p>
                        )}
                        <input
                          type="text"
                          value={p.instrucciones ?? ""}
                          onChange={(e) => cambiarInstruccion(p.cot_id, e.target.value)}
                          className={`${inputClass} mt-3 ${campoTactil}`}
                          placeholder="Indicaciones para este servicio (opcional)"
                          maxLength={2000}
                          aria-label={`Instrucciones para ${p.cot_id}`}
                        />
                      </li>
                      );
                    })}
                  </ul>
                )}
                {seleccionados.length > 0 && (
                  <button
                    type="button"
                    onClick={agregarDiligencia}
                    disabled={saving}
                    className="mt-2.5 w-full inline-flex items-center justify-center gap-2 h-11 rounded-xl border-2 border-dashed border-border text-sm font-medium text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-foreground cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <MailPlus className="h-4 w-4" />
                    Agregar otra diligencia
                  </button>
                )}
              </div>
            </section>

            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-200 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                {formError}
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-border flex flex-wrap items-center justify-end gap-2 sticky bottom-0 bg-card rounded-b-xl max-sm:px-4 max-sm:py-3 max-sm:rounded-none">
            {sinConfirmar > 0 && (
              <span className="mr-auto inline-flex items-center gap-1.5 text-[13px] font-medium text-amber-800 dark:text-amber-300 max-sm:basis-full">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                {sinConfirmar === 1 ? "Queda 1 dirección sin confirmar" : `Quedan ${sinConfirmar} direcciones sin confirmar`}
              </span>
            )}
            <button type="button" onClick={onClose} disabled={saving} className={`${botonTexto} max-sm:h-11`}>
              Cancelar
            </button>
            <button type="submit" disabled={saving} className={`${botonPrimario} max-sm:h-11 max-sm:flex-1`}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear ruta"}
            </button>
          </div>
        </form>
      </div>

      <NuevoConductorModal
        isOpen={nuevoConductorAbierto}
        onClose={() => setNuevoConductorAbierto(false)}
        onCreado={(conductor) => {
          onConductorCreado(conductor);
          setConductorId(conductor.id);
        }}
        notaFinal="Quedó elegido como conductor de esta ruta."
      />
    </div>
  );
}
