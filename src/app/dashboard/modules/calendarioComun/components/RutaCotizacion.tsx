"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Ban, Boxes, CalendarCheck, CalendarClock, Camera, Car,
  CheckCircle2, Circle, CircleDashed, Clock, History, Loader2, MapPin, Package, PackageCheck, PackageOpen, PackagePlus,
  Plug, RefreshCw, RotateCcw, Route as RouteIcon, SlidersHorizontal, StickyNote, Ticket, Trash2, Truck, UserRound, Warehouse,
  type LucideIcon,
} from "lucide-react";
import { direccionCompleta, enlaceGoogleMaps, faltantesDeChequeo, type Fase, type TipoParada } from "@/lib/rutas";
import type {
  EquipoDelServicio, FaseDelServicio, MovimientoDeBodega, ParadaDelServicio, RutaDelServicio, SeguimientoCotizacion,
} from "@/lib/seguimiento-cotizacion";
import {
  ESTADO_RUTA_UI, FASE_UI, TIPO_PARADA_UI, diaEnColombia, formatearDiaLargo, formatearRango, horaEnRuta, hoyISO,
} from "../../agendaLogistica/rutas/types";
import { MuestraColor } from "../../agendaLogistica/rutas/components/ColorCanasta";
import { EnlaceGoogleMaps } from "../../agendaLogistica/rutas/components/DireccionParada";
import { TONO_FASE, chipClass } from "../../agendaLogistica/rutas/components/ui";
import {
  RESERVA_ESTADO_CLASSES, RESERVA_ESTADO_LABELS, textoAdicionales, type ReservaEstado,
} from "../../agendaLogistica/inventario/types/reservas";
import { EVENTO_FUENTE_LABELS, etiquetaEvento } from "../../agendaLogistica/inventario/types/historial";
import { TIPO_ACTIVO_LABELS, type TipoActivo } from "../../agendaLogistica/inventario/types/unidades";
import { TIPO_ACTIVO_ICONS } from "../../agendaLogistica/inventario/utils/iconosTipoActivo";
import { useSeguimientoCotizacion } from "../hooks/useSeguimientoCotizacion";

type Tono = "hecho" | "curso" | "novedad" | "fallo" | "pendiente" | "apagado";

interface EstadoEtapa {
  tono: Tono;
  estado: string;
  detalle: string | null;
}

interface Etapa extends EstadoEtapa {
  clave: string;
  titulo: string;
  Icono: LucideIcon;
  espejo?: boolean;
}

interface LineaHito {
  texto: string;
  unidades?: string[];
  signo?: "+" | "−";
  alerta?: boolean;
}

interface Hito {
  clave: string;
  at: string;
  titulo: string;
  Icono: LucideIcon;
  tono: string;
  lineas: LineaHito[];
  pie: string | null;
}

const CIRCULO: Record<Tono, string> = {
  hecho: "bg-emerald-500 text-white ring-4 ring-emerald-500/20",
  curso: "bg-sky-500 text-white ring-4 ring-sky-500/20",
  novedad: "bg-amber-500 text-white ring-4 ring-amber-500/20",
  fallo: "bg-rose-500 text-white ring-4 ring-rose-500/20",
  pendiente: "bg-card text-muted-foreground border-2 border-dashed border-muted-foreground/40",
  apagado: "bg-muted text-muted-foreground/60",
};

const TEXTO_ESTADO: Record<Tono, string> = {
  hecho: "text-emerald-700 dark:text-emerald-400",
  curso: "text-sky-700 dark:text-sky-400",
  novedad: "text-amber-700 dark:text-amber-400",
  fallo: "text-rose-700 dark:text-rose-400",
  pendiente: "text-muted-foreground",
  apagado: "text-muted-foreground",
};

const PUNTO: Record<Tono, string> = {
  hecho: "bg-emerald-500",
  curso: "bg-sky-500",
  novedad: "bg-amber-500",
  fallo: "bg-rose-500",
  pendiente: "bg-muted-foreground/50",
  apagado: "bg-muted-foreground/30",
};

const TRAMO_SOLIDO: Record<Tono, string> = {
  hecho: "bg-emerald-400 dark:bg-emerald-600",
  curso: "bg-sky-400 dark:bg-sky-600",
  novedad: "bg-amber-400 dark:bg-amber-600",
  fallo: "bg-rose-400 dark:bg-rose-600",
  pendiente: "bg-border",
  apagado: "bg-border",
};

const TRAMO =
  "absolute left-[21px] top-12 bottom-1 md:bottom-auto md:top-[21px] md:left-[calc(50%+30px)] md:right-[calc(-50%+30px)]";

const MARCA: Partial<Record<Tono, { Icono: LucideIcon; color: string }>> = {
  hecho: { Icono: CheckCircle2, color: "text-emerald-600 dark:text-emerald-400" },
  novedad: { Icono: AlertTriangle, color: "text-amber-600 dark:text-amber-400" },
  fallo: { Icono: Ban, color: "text-rose-600 dark:text-rose-400" },
};

const TONOS_HITO = {
  primario: "bg-primary/10 text-primary",
  azul: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  cielo: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  turquesa: "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300",
  violeta: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  verde: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  ambar: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  rosa: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  gris: "bg-muted text-muted-foreground",
};

const ESTADO_EQUIPO: Record<ReservaEstado, string> = {
  tentativa: "Tentativa",
  confirmada: "En bodega",
  entregada: "Fuera de bodega",
  devuelta: "Devuelto a bodega",
  cancelada: "Cancelada",
};

const LLEVA: Record<TipoParada, string> = {
  entrega: "Lleva la entrega de este servicio",
  recogida: "Lleva la recogida de este servicio",
  entrega_recogida: "Lleva la entrega y la recogida de este servicio",
};

const boton =
  "inline-flex items-center justify-center gap-1.5 h-11 md:h-9 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:h-11";

function etiquetaEquipo(tipo: TipoActivo | null): string {
  return tipo ? TIPO_ACTIVO_LABELS[tipo] ?? String(tipo) : "Equipo";
}

function fechaCorta(dia: string): string {
  return new Date(`${dia}T12:00:00`).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });
}

function fechaHora(iso: string | null): string {
  const dia = diaEnColombia(iso);
  return iso && dia ? `${fechaCorta(dia)} · ${horaEnRuta(iso, dia)}` : "";
}

function aIso(valor: Date | string | null | undefined): string | null {
  if (!valor) return null;
  const d = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function unidadesDe(lista: EquipoDelServicio[]): number {
  return lista.reduce((n, e) => n + e.cantidad, 0);
}

function extremo(fechas: Array<string | null>, ultimo: boolean): string | null {
  const validas = fechas.filter((f): f is string => !!f).sort();
  if (validas.length === 0) return null;
  return ultimo ? validas[validas.length - 1] : validas[0];
}

function alcanzada(e: Etapa): boolean {
  return e.tono !== "pendiente" && e.tono !== "apagado";
}

function rutaDeFase(rutas: RutaDelServicio[], fase: Fase): RutaDelServicio | null {
  const candidatas = rutas.filter((r) => r.parada[fase].aplica);
  const registradas = candidatas.filter((r) => r.parada[fase].estado !== "pendiente");
  if (registradas.length) return registradas[registradas.length - 1];
  const vivas = candidatas.filter((r) => r.parada.estado !== "cancelada");
  if (vivas.length) return vivas[vivas.length - 1];
  return candidatas.length ? candidatas[candidatas.length - 1] : null;
}

function etapaFase(fase: Fase, rutas: RutaDelServicio[] | null): EstadoEtapa {
  if (rutas === null) return { tono: "apagado", estado: "Sin datos de rutas", detalle: null };
  const ruta = rutaDeFase(rutas, fase);
  if (!ruta) return { tono: "pendiente", estado: "Sin ruta asignada", detalle: "Logística todavía no la programa" };
  const p = ruta.parada;
  const datos = p[fase];
  const codigo = ruta.codigo ?? `Ruta ${ruta.id}`;
  if (datos.estado !== "pendiente") {
    const faltan = fase === "recogida" ? faltantesDeChequeo(p.recogida.detalle) : [];
    const novedad = datos.estado === "novedad" || faltan.length > 0;
    const hecha = fase === "entrega" ? "Entregado" : "Recogido";
    return {
      tono: novedad ? "novedad" : "hecho",
      estado: faltan.length ? `${hecha} con faltantes` : novedad ? `${hecha} con novedad` : hecha,
      detalle: fechaHora(datos.at) || null,
    };
  }
  if (p.estado === "cancelada") {
    return {
      tono: "fallo",
      estado: fase === "entrega" ? "No se pudo entregar" : "No se pudo recoger",
      detalle: p.no_se_pudo_motivo,
    };
  }
  if (ruta.estado === "en_curso") {
    return { tono: "curso", estado: "Ruta en curso", detalle: `${codigo} · ${ruta.conductor_nombre || "conductor sin nombre"}` };
  }
  return { tono: "pendiente", estado: "Programada", detalle: `${formatearRango(ruta.fecha_inicio, ruta.fecha_fin)} · ${codigo}` };
}

function etapaSalida(equipos: EquipoDelServicio[] | null): EstadoEtapa {
  if (equipos === null) return { tono: "apagado", estado: "Sin datos del inventario", detalle: null };
  if (equipos.length === 0) return { tono: "apagado", estado: "Sin equipo de bodega", detalle: null };
  const total = unidadesDe(equipos);
  const fuera = equipos.filter((e) => e.estado === "entregada" || e.estado === "devuelta");
  if (fuera.length === equipos.length) {
    return { tono: "hecho", estado: "Salió de bodega", detalle: fechaHora(extremo(fuera.map((e) => e.entregadaEn), false)) || null };
  }
  if (fuera.length > 0) {
    return { tono: "curso", estado: `Salieron ${unidadesDe(fuera)} de ${total}`, detalle: "El resto sigue en bodega" };
  }
  if (equipos.every((e) => e.estado === "tentativa")) {
    return { tono: "pendiente", estado: "Reserva tentativa", detalle: "La cotización no está aprobada" };
  }
  const asignadas = equipos.reduce((n, e) => n + Math.min(e.unidades.length, e.cantidad), 0);
  if (asignadas < total) {
    return { tono: "pendiente", estado: "Falta asignar equipos", detalle: `${asignadas} de ${total} asignados` };
  }
  return { tono: "pendiente", estado: "Listo en bodega", detalle: "Falta registrar la salida" };
}

function etapaEvento(primera: string | null, segunda: string | null): EstadoEtapa & { paso: boolean } {
  const dia1 = diaEnColombia(primera);
  if (!primera || !dia1) return { tono: "apagado", estado: "Sin fecha", detalle: null, paso: false };
  const dia2 = diaEnColombia(segunda);
  const ultimo = dia2 && dia2 > dia1 ? dia2 : dia1;
  const hoy = hoyISO();
  const detalle = dia2 && dia2 !== dia1 ? `${fechaCorta(dia1)} y ${fechaCorta(dia2)}` : fechaHora(primera);
  if (hoy < dia1) return { tono: "pendiente", estado: "Programado", detalle, paso: false };
  if (hoy > ultimo) return { tono: "hecho", estado: "Ya pasó", detalle, paso: true };
  return { tono: "curso", estado: hoy === dia1 || hoy === dia2 ? "Es hoy" : "Entre convocatorias", detalle, paso: false };
}

function etapaRegreso(
  equipos: EquipoDelServicio[] | null,
  eventoPaso: boolean,
  recogida: EstadoEtapa,
  recogidaAsignada: boolean,
  llegoOficina: boolean
): EstadoEtapa {
  if (equipos === null) return { tono: "apagado", estado: "Sin datos del inventario", detalle: null };
  if (equipos.length === 0) return { tono: "apagado", estado: "Sin equipo de bodega", detalle: null };
  const total = unidadesDe(equipos);
  const devueltos = equipos.filter((e) => e.estado === "devuelta");
  const fuera = equipos.filter((e) => e.estado === "entregada");
  if (devueltos.length === equipos.length) {
    return { tono: "hecho", estado: "Volvió todo", detalle: fechaHora(extremo(devueltos.map((e) => e.devueltaEn), true)) || null };
  }
  if (devueltos.length > 0) {
    return {
      tono: "curso",
      estado: `Volvieron ${unidadesDe(devueltos)} de ${total}`,
      detalle: fuera.length ? `${unidadesDe(fuera)} siguen afuera` : null,
    };
  }
  if (fuera.length > 0) {
    if (recogida.tono === "hecho" || recogida.tono === "novedad") {
      return llegoOficina
        ? { tono: "curso", estado: "Llegó a la oficina", detalle: "Falta que bodega confirme la devolución" }
        : { tono: "curso", estado: "De vuelta a bodega", detalle: "Falta registrar la devolución" };
    }
    if (recogida.tono === "curso") return { tono: "pendiente", estado: "Fuera de bodega", detalle: "La recogida está en camino" };
    if (recogida.tono === "fallo") return { tono: "novedad", estado: "Sigue fuera de bodega", detalle: "No se pudo recoger" };
    if (eventoPaso && !recogidaAsignada) {
      return { tono: "novedad", estado: "Sigue fuera de bodega", detalle: "La recogida no tiene ruta" };
    }
    return {
      tono: "pendiente",
      estado: "Fuera de bodega",
      detalle: eventoPaso ? "Espera la recogida" : "Vuelve después del evento",
    };
  }
  return { tono: "pendiente", estado: "Todavía no sale", detalle: null };
}

function llegoOficinaConRecogida(rutas: RutaDelServicio[] | null): boolean {
  const ruta = rutas ? rutaDeFase(rutas, "recogida") : null;
  return !!ruta && ruta.parada.recogida.estado !== "pendiente" && !!ruta.finalizada_at;
}

function calcularEtapas(datos: SeguimientoCotizacion, primera: string | null, segunda: string | null): Etapa[] {
  const evento = etapaEvento(primera, segunda);
  const recogida = etapaFase("recogida", datos.rutas);
  return [
    { clave: "salida", titulo: "Sale de bodega", Icono: Warehouse, ...etapaSalida(datos.equipos) },
    { clave: "entrega", titulo: "Entrega", Icono: Truck, ...etapaFase("entrega", datos.rutas) },
    { clave: "evento", titulo: "Evento", Icono: CalendarCheck, tono: evento.tono, estado: evento.estado, detalle: evento.detalle },
    { clave: "recogida", titulo: "Recogida", Icono: Truck, espejo: true, ...recogida },
    {
      clave: "regreso",
      titulo: "Vuelve a bodega",
      Icono: Warehouse,
      ...etapaRegreso(
        datos.equipos,
        evento.paso,
        recogida,
        !!datos.rutas && !!rutaDeFase(datos.rutas, "recogida"),
        llegoOficinaConRecogida(datos.rutas)
      ),
    },
  ];
}

function resumenActual(
  etapas: Etapa[],
  equipos: EquipoDelServicio[] | null,
  llegoOficina: boolean
): { texto: string; tono: Tono } | null {
  const [salida, entrega, , recogida, regreso] = etapas;
  const lista = equipos ?? [];
  const hayEquipo = lista.length > 0;
  if (regreso.tono === "hecho") return { texto: "Todo el equipo volvió a bodega", tono: "hecho" };
  if (lista.some((e) => e.estado === "devuelta")) return { texto: "Parte del equipo ya volvió a bodega", tono: "curso" };
  if (recogida.tono === "hecho" || recogida.tono === "novedad") {
    return {
      texto: !hayEquipo
        ? "Ya se recogió"
        : llegoOficina
          ? "Llegó a la oficina; falta que bodega confirme la devolución"
          : "Ya se recogió; falta que bodega registre el regreso",
      tono: recogida.tono === "novedad" ? "novedad" : "curso",
    };
  }
  if (recogida.tono === "fallo") return { texto: "No se pudo recoger", tono: "fallo" };
  if (recogida.tono === "curso") return { texto: "La ruta de recogida está en curso", tono: "curso" };
  if (entrega.tono === "hecho" || entrega.tono === "novedad") {
    return {
      texto: hayEquipo ? "El equipo está en el sitio del evento" : "Ya se entregó",
      tono: entrega.tono === "novedad" ? "novedad" : "curso",
    };
  }
  if (entrega.tono === "fallo") return { texto: "No se pudo entregar", tono: "fallo" };
  if (entrega.tono === "curso") return { texto: "La ruta de entrega está en curso", tono: "curso" };
  if (salida.tono === "hecho" || salida.tono === "curso") return { texto: "El equipo salió de bodega", tono: "curso" };
  if (!hayEquipo) return null;
  return {
    texto: lista.every((e) => e.estado === "tentativa")
      ? "El equipo está reservado como tentativo"
      : "El equipo está en bodega",
    tono: "pendiente",
  };
}

function visualDeMovimiento(m: MovimientoDeBodega): { Icono: LucideIcon; tono: string } {
  switch (m.tipo) {
    case "creada":
      return { Icono: PackagePlus, tono: TONOS_HITO.primario };
    case "equipos":
      return { Icono: Boxes, tono: TONOS_HITO.azul };
    case "cantidad":
      return { Icono: SlidersHorizontal, tono: TONOS_HITO.ambar };
    case "fechas":
      return { Icono: CalendarClock, tono: TONOS_HITO.ambar };
    case "notas":
      return { Icono: StickyNote, tono: TONOS_HITO.gris };
    case "fichos":
      return { Icono: Ticket, tono: TONOS_HITO.cielo };
    case "adicionales":
      return { Icono: Plug, tono: TONOS_HITO.turquesa };
    case "eliminada":
      return { Icono: Trash2, tono: TONOS_HITO.gris };
    default:
      break;
  }
  switch (m.estadoNuevo) {
    case "entregada":
      return { Icono: ArrowUpFromLine, tono: TONOS_HITO.violeta };
    case "devuelta":
      return { Icono: ArrowDownToLine, tono: TONOS_HITO.verde };
    case "cancelada":
      return { Icono: Ban, tono: TONOS_HITO.gris };
    case "confirmada":
      return m.estadoAnterior === "entregada"
        ? { Icono: RotateCcw, tono: TONOS_HITO.ambar }
        : { Icono: CheckCircle2, tono: TONOS_HITO.azul };
    default:
      return { Icono: CircleDashed, tono: TONOS_HITO.ambar };
  }
}

function lineasDeMovimiento(m: MovimientoDeBodega): LineaHito[] {
  const equipo = m.tipoActivo
    ? `${m.cantidad != null ? `${m.cantidad} × ` : ""}${etiquetaEquipo(m.tipoActivo)}`
    : null;
  if (m.tipo === "equipos") {
    const lineas: LineaHito[] = [];
    if (m.unidadesAgregadas.length) {
      lineas.push({ texto: etiquetaEquipo(m.tipoActivo), unidades: m.unidadesAgregadas, signo: "+" });
    }
    if (m.unidadesQuitadas.length) {
      lineas.push({ texto: etiquetaEquipo(m.tipoActivo), unidades: m.unidadesQuitadas, signo: "−" });
    }
    return lineas.length ? lineas : [{ texto: m.resumen }];
  }
  if (m.tipo === "creada") return [{ texto: equipo ?? m.resumen }];
  if (m.tipo === "estado") {
    const conUnidades = m.estadoNuevo === "entregada" || m.estadoNuevo === "devuelta";
    return [{ texto: equipo ?? m.resumen, unidades: conUnidades ? m.unidadNombres : undefined }];
  }
  return [{ texto: m.resumen }];
}

function hitosDeBodega(movimientos: MovimientoDeBodega[]): Hito[] {
  const grupos = new Map<string, MovimientoDeBodega[]>();
  for (const m of movimientos) {
    if (!m.fecha) continue;
    const clave = [m.tipo, m.estadoAnterior ?? "", m.estadoNuevo ?? "", m.fuente, m.quien ?? "", m.fecha.slice(0, 16)].join("|");
    const grupo = grupos.get(clave);
    if (grupo) grupo.push(m);
    else grupos.set(clave, [m]);
  }
  return Array.from(grupos.values()).map((grupo) => {
    const m = grupo[0];
    const lineas = grupo.flatMap(lineasDeMovimiento);
    const sinUnidades = lineas.every((l) => !l.unidades?.length);
    return {
      clave: `b:${m.id}`,
      at: m.fecha as string,
      titulo: etiquetaEvento(m),
      ...visualDeMovimiento(m),
      lineas: sinUnidades && lineas.length > 1 ? [{ texto: lineas.map((l) => l.texto).join(" · ") }] : lineas,
      pie: [EVENTO_FUENTE_LABELS[m.fuente] ?? m.fuente, m.quien].filter(Boolean).join(" · ") || null,
    };
  });
}

function hitosDeRutas(rutas: RutaDelServicio[]): Hito[] {
  const hitos: Hito[] = [];
  for (const ruta of rutas) {
    const codigo = ruta.codigo ?? `Ruta ${ruta.id}`;
    const conductor = ruta.conductor_nombre || "Conductor sin nombre";
    const p = ruta.parada;
    if (ruta.iniciada_at) {
      hitos.push({
        clave: `r${ruta.id}:inicio`,
        at: ruta.iniciada_at,
        titulo: `Empezó la ruta ${codigo}`,
        Icono: Truck,
        tono: TONOS_HITO.cielo,
        lineas: [{ texto: [conductor, ruta.vehiculo].filter(Boolean).join(" · ") }],
        pie: LLEVA[p.tipo],
      });
    }
    for (const fase of ["entrega", "recogida"] as const) {
      const datos = p[fase];
      if (!datos.aplica || datos.estado === "pendiente" || !datos.at) continue;
      const faltan = fase === "recogida" ? faltantesDeChequeo(p.recogida.detalle) : [];
      const lineas: LineaHito[] = [];
      if (datos.persona) lineas.push({ texto: `${fase === "entrega" ? "Recibió" : "Entregó"}: ${datos.persona}` });
      for (const f of faltan) lineas.push({ texto: `Faltaron ${f.esperado - f.recogido} × ${f.nombre}`, alerta: true });
      if (datos.notas) lineas.push({ texto: datos.notas });
      hitos.push({
        clave: `r${ruta.id}:${fase}`,
        at: datos.at,
        titulo: `${fase === "entrega" ? "Entregado en el sitio" : "Recogido en el sitio"}${
          datos.estado === "novedad" ? " con novedad" : ""
        }`,
        Icono: fase === "entrega" ? PackageCheck : PackageOpen,
        tono: datos.estado === "novedad" || faltan.length ? TONOS_HITO.ambar : TONOS_HITO.verde,
        lineas,
        pie: `${codigo} · ${datos.porLogistica ? "registrado por logística" : conductor}`,
      });
    }
    if (p.estado === "cancelada" && p.no_se_pudo_at) {
      hitos.push({
        clave: `r${ruta.id}:no`,
        at: p.no_se_pudo_at,
        titulo: p.tipo === "recogida" ? "No se pudo recoger" : "No se pudo entregar",
        Icono: Ban,
        tono: TONOS_HITO.rosa,
        lineas: p.no_se_pudo_motivo ? [{ texto: `Motivo: ${p.no_se_pudo_motivo}` }] : [],
        pie: `${codigo} · ${conductor}`,
      });
    }
  }
  return hitos;
}

function hitosPorDia(datos: SeguimientoCotizacion): Array<{ dia: string; hitos: Hito[] }> {
  const hitos = [...hitosDeBodega(datos.movimientos ?? []), ...hitosDeRutas(datos.rutas ?? [])].sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at)
  );
  const dias: Array<{ dia: string; hitos: Hito[] }> = [];
  for (const hito of hitos) {
    const dia = diaEnColombia(hito.at) ?? "";
    const actual = dias[dias.length - 1];
    if (actual && actual.dia === dia) actual.hitos.push(hito);
    else dias.push({ dia, hitos: [hito] });
  }
  return dias;
}

interface Props {
  cotizacion: string;
  primera: Date | string | null | undefined;
  segunda: string | null | undefined;
}

export default function RutaCotizacion({ cotizacion, primera, segunda }: Props) {
  const { datos, loading, error, actualizado, recargar } = useSeguimientoCotizacion(cotizacion);
  const primeraIso = aIso(primera);
  const segundaIso = aIso(segunda);

  const etapas = useMemo(
    () => (datos ? calcularEtapas(datos, primeraIso, segundaIso) : []),
    [datos, primeraIso, segundaIso]
  );

  if (!cotizacion) {
    return <Vacio Icono={RouteIcon} titulo="Esta cotización no tiene número" texto="Sin número no se puede buscar su ruta." />;
  }

  if (!datos) {
    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          Consultando la ruta y el equipo…
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-8 text-center text-sm text-amber-900 dark:text-amber-100">
        <AlertTriangle className="h-6 w-6" />
        <p>{error || "No se pudo cargar la ruta de esta cotización"}</p>
        <button type="button" onClick={recargar} className={boton}>
          <RefreshCw className="h-4 w-4" />
          Reintentar
        </button>
      </div>
    );
  }

  const hayEquipo = (datos.equipos?.length ?? 0) > 0 || (datos.fichos ?? 0) > 0;
  const sinNada =
    datos.rutas !== null &&
    datos.equipos !== null &&
    datos.rutas.length === 0 &&
    !hayEquipo &&
    (datos.movimientos?.length ?? 0) === 0;
  const ahora = resumenActual(etapas, datos.equipos, llegoOficinaConRecogida(datos.rutas));
  const horaActualizado = actualizado
    ? new Date(actualizado).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" })
    : null;

  const actualizar = (
    <div className="flex items-center gap-3">
      {horaActualizado && <span className="text-[13px] text-muted-foreground">Actualizado {horaActualizado}</span>}
      <button type="button" onClick={recargar} disabled={loading} className={boton}>
        <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        Actualizar
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <p>No se pudo actualizar: {error}. Lo que ves es de la última consulta.</p>
        </div>
      )}

      {sinNada ? (
        <div className="bg-muted/20 rounded-lg p-4">
          <Vacio
            Icono={RouteIcon}
            titulo="Esta cotización todavía no tiene ruta ni equipo"
            texto="Aquí vas a ver el recorrido del equipo: la salida de bodega, la entrega, el evento, la recogida y el regreso. Aparece cuando los ítems de la cotización piden equipo o Logística la agrega a una ruta."
          >
            {actualizar}
          </Vacio>
        </div>
      ) : (
        <>
          <section className="bg-muted/20 rounded-lg p-4">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <RouteIcon className="w-5 h-5" />
                  Recorrido del equipo
                </h3>
                {ahora && (
                  <p className="mt-1 flex items-center gap-2 text-sm font-medium text-foreground">
                    <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${PUNTO[ahora.tono]}`} aria-hidden />
                    {ahora.texto}
                  </p>
                )}
              </div>
              {actualizar}
            </div>
            <ol className="grid grid-cols-1 md:grid-cols-5">
              {etapas.map((etapa, i) => (
                <PasoRecorrido key={etapa.clave} etapa={etapa} siguiente={etapas[i + 1]} />
              ))}
            </ol>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="min-w-0 space-y-6">
              <SeccionRutas rutas={datos.rutas} />
              <SeccionEquipos equipos={datos.equipos} fichos={datos.fichos} rutas={datos.rutas} />
            </div>
            <SeccionMovimientos datos={datos} />
          </div>
        </>
      )}
    </div>
  );
}

function PasoRecorrido({ etapa, siguiente }: { etapa: Etapa; siguiente?: Etapa }) {
  const marca = MARCA[etapa.tono];
  const activo = !!siguiente && alcanzada(etapa) && alcanzada(siguiente);
  return (
    <li className="relative flex gap-3 pb-6 last:pb-0 md:flex-col md:items-center md:gap-0 md:px-2 md:pb-0 md:text-center">
      {siguiente && (
        <span
          aria-hidden
          className={`${TRAMO} ${
            activo
              ? `w-0.5 rounded-full md:h-0.5 md:w-auto ${TRAMO_SOLIDO[siguiente.tono]}`
              : "w-0 border-l-2 border-dashed border-muted-foreground/30 md:h-0 md:w-auto md:border-l-0 md:border-t-2"
          }`}
        />
      )}
      <span className={`relative grid h-11 w-11 flex-shrink-0 place-items-center rounded-full ${CIRCULO[etapa.tono]}`}>
        <etapa.Icono className={`h-5 w-5 ${etapa.espejo ? "-scale-x-100" : ""}`} />
        {marca && (
          <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-card">
            <marca.Icono className={`h-4 w-4 ${marca.color}`} />
          </span>
        )}
      </span>
      <div className="min-w-0 pt-0.5 md:mt-3 md:pt-0">
        <p className="text-sm font-semibold text-foreground">{etapa.titulo}</p>
        <p className={`text-[13px] font-medium ${TEXTO_ESTADO[etapa.tono]}`}>{etapa.estado}</p>
        {etapa.detalle && <p className="mt-0.5 text-[13px] text-muted-foreground break-words">{etapa.detalle}</p>}
      </div>
    </li>
  );
}

function TituloSeccion({ Icono, titulo, cuenta }: { Icono: LucideIcon; titulo: string; cuenta?: number | null }) {
  return (
    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
      <Icono className="w-5 h-5" />
      {titulo}
      {cuenta != null && (
        <span className="rounded-full bg-muted px-2 py-0.5 text-[13px] font-medium text-muted-foreground tabular-nums">
          {cuenta}
        </span>
      )}
    </h3>
  );
}

function Vacio({
  Icono, titulo, texto, children,
}: {
  Icono: LucideIcon;
  titulo: string;
  texto: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icono className="h-6 w-6" />
      </span>
      <p className="text-sm font-semibold text-foreground">{titulo}</p>
      <p className="max-w-md text-sm text-muted-foreground">{texto}</p>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}

function SinDatos({ texto }: { texto: string }) {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5 text-sm text-amber-900 dark:text-amber-100">
      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
      {texto}
    </p>
  );
}

function Nota({ texto }: { texto: string }) {
  return (
    <p className="rounded-lg border border-dashed border-border bg-card px-3 py-4 text-center text-sm text-muted-foreground">
      {texto}
    </p>
  );
}

function SeccionRutas({ rutas }: { rutas: RutaDelServicio[] | null }) {
  return (
    <section className="bg-muted/20 rounded-lg p-4">
      <TituloSeccion Icono={Truck} titulo="Rutas" cuenta={rutas?.length} />
      {rutas === null ? (
        <SinDatos texto="No se pudieron consultar las rutas. Intenta actualizar en un momento." />
      ) : rutas.length === 0 ? (
        <Nota texto="Ninguna ruta lleva esta cotización todavía. Logística las arma en Agendas › Logística › Rutas." />
      ) : (
        <div className="space-y-3">
          {rutas.map((ruta) => (
            <TarjetaRuta key={ruta.id} ruta={ruta} />
          ))}
        </div>
      )}
    </section>
  );
}

function Dato({ Icono, etiqueta, children }: { Icono: LucideIcon; etiqueta: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
        <Icono className="h-4 w-4 flex-shrink-0" />
        {etiqueta}
      </dt>
      <dd className="min-w-0 font-medium text-foreground break-words">{children}</dd>
    </>
  );
}

function TarjetaRuta({ ruta }: { ruta: RutaDelServicio }) {
  const p = ruta.parada;
  const estado = ESTADO_RUTA_UI[ruta.estado];
  const fases = (["entrega", "recogida"] as const).filter((f) => p[f].aplica);
  const direccion = direccionCompleta(p);
  const mapa = enlaceGoogleMaps(p);
  return (
    <article className="rounded-xl border border-border bg-card p-3 md:p-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className="font-mono text-sm font-semibold text-foreground">{ruta.codigo ?? `Ruta ${ruta.id}`}</span>
        <span className={`${chipClass} ${estado.clase}`}>{estado.label}</span>
        <span className={`${chipClass} bg-muted text-foreground ring-border`}>{TIPO_PARADA_UI[p.tipo].corto}</span>
        <span className="text-[13px] text-muted-foreground md:ml-auto">{formatearRango(ruta.fecha_inicio, ruta.fecha_fin)}</span>
      </div>
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
        <Dato Icono={UserRound} etiqueta="Conductor">{ruta.conductor_nombre || "Sin nombre"}</Dato>
        {ruta.vehiculo && <Dato Icono={Car} etiqueta="Vehículo">{ruta.vehiculo}</Dato>}
        <Dato Icono={RouteIcon} etiqueta="Parada">
          {p.orden > 0 ? `${p.orden} de ${ruta.total_paradas}` : `Sin ordenar · ${ruta.total_paradas} en la ruta`}
        </Dato>
        {ruta.iniciada_at && <Dato Icono={Clock} etiqueta="Inició">{fechaHora(ruta.iniciada_at)}</Dato>}
      </dl>
      <div className={`mt-3 grid grid-cols-1 gap-3 ${fases.length > 1 ? "md:grid-cols-2" : ""}`}>
        {fases.map((fase) => (
          <TarjetaFase key={fase} fase={fase} datos={p[fase]} parada={p} />
        ))}
      </div>
      {(direccion || mapa) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex min-w-0 items-start gap-1.5">
            <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span className="break-words">{direccion || "Ubicación en Google Maps"}</span>
          </span>
          {mapa && (
            <EnlaceGoogleMaps
              href={mapa}
              className="inline-flex items-center gap-1.5 rounded-md py-2 text-[13px] font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 md:px-1.5 md:py-0.5 pointer-coarse:min-h-11"
            >
              Ver en Google Maps
            </EnlaceGoogleMaps>
          )}
        </div>
      )}
    </article>
  );
}

function textoEvidencia(datos: FaseDelServicio): string {
  const partes: string[] = [];
  if (datos.fotos > 0) partes.push(`${datos.fotos} foto${datos.fotos === 1 ? "" : "s"}`);
  if (datos.firma) partes.push("firma");
  return `Con ${partes.join(" y ")}`;
}

function TarjetaFase({ fase, datos, parada }: { fase: Fase; datos: FaseDelServicio; parada: ParadaDelServicio }) {
  const noSePudo = parada.estado === "cancelada" && datos.estado === "pendiente";
  const faltantes = fase === "recogida" ? faltantesDeChequeo(parada.recogida.detalle) : [];
  const caja = noSePudo ? "border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30" : TONO_FASE[datos.estado];
  const Icono = noSePudo ? Ban : datos.estado === "hecha" ? CheckCircle2 : datos.estado === "novedad" ? AlertTriangle : Circle;
  const colorIcono = noSePudo
    ? "text-rose-600 dark:text-rose-400"
    : datos.estado === "hecha"
      ? "text-emerald-600 dark:text-emerald-400"
      : datos.estado === "novedad"
        ? "text-amber-600 dark:text-amber-400"
        : "text-muted-foreground";
  const titulo = noSePudo
    ? fase === "entrega"
      ? "No se pudo entregar"
      : "No se pudo recoger"
    : datos.estado === "hecha"
      ? FASE_UI[fase].hecha
      : datos.estado === "novedad"
        ? `${FASE_UI[fase].hecha} con novedad`
        : fase === "entrega"
          ? "Falta entregar"
          : "Falta recoger";
  const cuando = noSePudo ? parada.no_se_pudo_at : datos.at;

  return (
    <div className={`rounded-lg border-2 px-3 py-2.5 ${caja}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-0.5">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted-foreground">{FASE_UI[fase].label}</p>
          <p className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
            <Icono className={`h-4 w-4 flex-shrink-0 ${colorIcono}`} />
            {titulo}
          </p>
        </div>
        {cuando && <span className="text-[13px] text-muted-foreground tabular-nums">{fechaHora(cuando)}</span>}
      </div>
      {noSePudo && parada.no_se_pudo_motivo && (
        <p className="mt-2 text-sm text-foreground break-words">
          <span className="text-muted-foreground">Motivo:</span> {parada.no_se_pudo_motivo}
        </p>
      )}
      {datos.estado !== "pendiente" && (
        <div className="mt-2 space-y-1 text-sm">
          {datos.persona && (
            <p className="break-words">
              <span className="text-muted-foreground">{fase === "entrega" ? "Recibió:" : "Entregó:"}</span>{" "}
              <span className="font-medium text-foreground">{datos.persona}</span>
            </p>
          )}
          {datos.notas && <p className="text-foreground break-words">{datos.notas}</p>}
          {faltantes.map((f) => (
            <p key={f.reservaId} className="font-semibold text-amber-800 dark:text-amber-300">
              Faltaron {f.esperado - f.recogido} × {f.nombre}
            </p>
          ))}
          {(datos.fotos > 0 || datos.firma) && (
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <Camera className="h-4 w-4 flex-shrink-0" />
              {textoEvidencia(datos)}
            </p>
          )}
          {datos.porLogistica && <p className="text-muted-foreground">Registrada por logística</p>}
        </div>
      )}
    </div>
  );
}

function SeccionEquipos({
  equipos, fichos, rutas,
}: {
  equipos: EquipoDelServicio[] | null;
  fichos: number | null;
  rutas: RutaDelServicio[] | null;
}) {
  const conteos = useMemo(() => {
    const mapa = new Map<string, { esperado: number; recogido: number }>();
    for (const ruta of rutas ?? []) {
      for (const f of faltantesDeChequeo(ruta.parada.recogida.detalle)) {
        mapa.set(f.reservaId, { esperado: f.esperado, recogido: f.recogido });
      }
    }
    return mapa;
  }, [rutas]);

  return (
    <section className="bg-muted/20 rounded-lg p-4">
      <TituloSeccion Icono={Package} titulo="Equipos" cuenta={equipos ? unidadesDe(equipos) : null} />
      {equipos === null ? (
        <SinDatos texto="No se pudo consultar el inventario. Intenta actualizar en un momento." />
      ) : equipos.length === 0 && !fichos ? (
        <Nota texto="Esta cotización no lleva equipo de bodega." />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {equipos.map((equipo) => (
            <FilaEquipo key={equipo.reservaId} equipo={equipo} conteo={conteos.get(equipo.reservaId)} />
          ))}
          {!!fichos && (
            <li className="flex items-start gap-3 p-3">
              <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
                <Ticket className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  <span className="tabular-nums">{fichos}</span> fichos
                </p>
                <p className="text-[13px] text-muted-foreground">No se inventarían: solo se anota cuántos van</p>
              </div>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

function FilaEquipo({
  equipo, conteo,
}: {
  equipo: EquipoDelServicio;
  conteo?: { esperado: number; recogido: number };
}) {
  const Icono = TIPO_ACTIVO_ICONS[equipo.tipo] ?? Package;
  const asignadas = equipo.unidades.length;
  const faltanAsignar = equipo.estado !== "tentativa" && asignadas < equipo.cantidad ? equipo.cantidad - asignadas : 0;
  return (
    <li className="flex items-start gap-3 p-3">
      <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
        <Icono className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm font-semibold text-foreground">
            <span className="tabular-nums">{equipo.cantidad}</span> × {etiquetaEquipo(equipo.tipo)}
          </p>
          <span
            title={`Reserva ${RESERVA_ESTADO_LABELS[equipo.estado].toLowerCase()}`}
            className={`rounded-full border px-2 py-0.5 text-xs font-medium ${RESERVA_ESTADO_CLASSES[equipo.estado]}`}
          >
            {ESTADO_EQUIPO[equipo.estado]}
          </span>
          {textoAdicionales(equipo) && (
            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-teal-700 dark:text-teal-300">
              <Plug className="h-3.5 w-3.5" />+ {textoAdicionales(equipo)}
            </span>
          )}
        </div>
        {asignadas > 0 ? (
          <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-foreground/85">
            {equipo.unidades.map((unidad) => (
              <li key={unidad} className="inline-flex items-center gap-1.5">
                <MuestraColor nombreUnidad={unidad} />
                {unidad}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-[13px] text-muted-foreground">
            {equipo.estado === "tentativa"
              ? "Bodega asigna los equipos cuando se apruebe la cotización"
              : "Bodega todavía no asigna los equipos"}
          </p>
        )}
        {faltanAsignar > 0 && asignadas > 0 && (
          <p className="mt-0.5 text-[13px] font-medium text-amber-700 dark:text-amber-400">Falta asignar {faltanAsignar}</p>
        )}
        {conteo && (
          <p className="mt-0.5 text-[13px] font-semibold text-amber-800 dark:text-amber-300">
            En la recogida volvieron {conteo.recogido} de {conteo.esperado}
          </p>
        )}
      </div>
    </li>
  );
}

function SeccionMovimientos({ datos }: { datos: SeguimientoCotizacion }) {
  const dias = useMemo(() => hitosPorDia(datos), [datos]);
  const total = dias.reduce((n, d) => n + d.hitos.length, 0);
  return (
    <section className="bg-muted/20 rounded-lg p-4 min-w-0">
      <TituloSeccion Icono={History} titulo="Movimientos" cuenta={total} />
      {datos.movimientos === null && (
        <div className="mb-4">
          <SinDatos texto="No se pudo consultar el historial de bodega: solo se ven los registros de las rutas." />
        </div>
      )}
      {total === 0 ? (
        <Nota texto="Todavía no hay movimientos." />
      ) : (
        <ol className="space-y-5">
          {dias.map(({ dia, hitos }) => (
            <li key={dia}>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {dia ? formatearDiaLargo(dia) : "Sin fecha"}
              </p>
              <ol>
                {hitos.map((hito, i) => (
                  <li key={hito.clave} className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 pb-4 last:pb-0">
                    {i < hitos.length - 1 && (
                      <span aria-hidden className="absolute left-4 top-9 bottom-1 w-px -translate-x-1/2 bg-border" />
                    )}
                    <span className={`grid h-8 w-8 place-items-center rounded-full ${hito.tono}`}>
                      <hito.Icono className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 pt-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p className="text-sm font-semibold text-foreground">{hito.titulo}</p>
                        <span className="text-[13px] text-muted-foreground tabular-nums">{horaEnRuta(hito.at, dia)}</span>
                      </div>
                      {hito.lineas.length > 0 && (
                        <ul className="mt-0.5 space-y-0.5">
                          {hito.lineas.map((linea, j) => (
                            <LineaDeHito key={j} linea={linea} />
                          ))}
                        </ul>
                      )}
                      {hito.pie && <p className="mt-0.5 text-[13px] text-muted-foreground break-words">{hito.pie}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function LineaDeHito({ linea }: { linea: LineaHito }) {
  return (
    <li
      className={`text-sm break-words ${
        linea.alerta ? "font-semibold text-amber-800 dark:text-amber-300" : "text-foreground/90"
      }`}
    >
      {linea.texto}
      {linea.unidades && linea.unidades.length > 0 && (
        <>
          <span className="text-muted-foreground">: </span>
          {linea.signo && (
            <span
              className={`font-semibold ${
                linea.signo === "+" ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"
              }`}
            >
              {linea.signo}{" "}
            </span>
          )}
          {linea.unidades.map((unidad, k) => (
            <React.Fragment key={unidad}>
              {k > 0 && ", "}
              <span className="inline-flex items-center gap-1 align-middle">
                <MuestraColor nombreUnidad={unidad} />
                {unidad}
              </span>
            </React.Fragment>
          ))}
        </>
      )}
    </li>
  );
}
