export type {
  ChequeoRecogida,
  ClaseParada,
  Conductor,
  EstadoFase,
  EstadoPago,
  EstadoParada,
  EstadoRuta,
  Fase,
  FaseParada,
  ParadaInput,
  ParadaRuta,
  Ruta,
  TipoParada,
} from "@/lib/rutas";

export {
  ESTADOS_PARADA, ESTADOS_RUTA, TIPOS_PARADA, confirmaEliminacion, esClaveDiligencia, faseAplica, fasesDeTipo,
  fraseParaEliminar, nombreDeParada, nuevaClaveDiligencia,
} from "@/lib/rutas";

import type { EstadoFase, EstadoParada, EstadoRuta, Fase, ParadaRuta, Ruta, TipoParada } from "@/lib/rutas";
import { nombreDeParada } from "@/lib/rutas";

export const TIPO_PARADA_UI: Record<TipoParada, { label: string; corto: string }> = {
  entrega_recogida: { label: "Entregar + recoger", corto: "Entrega + recogida" },
  entrega: { label: "Entregar", corto: "Entrega" },
  recogida: { label: "Recoger", corto: "Recogida" },
};

export function resumenParadas(paradas: Pick<ParadaRuta, "clase">[]): string {
  const diligencias = paradas.filter((p) => p.clase === "diligencia").length;
  const servicios = paradas.length - diligencias;
  const partes: string[] = [];
  if (servicios || !diligencias) partes.push(`${servicios} servicio${servicios === 1 ? "" : "s"}`);
  if (diligencias) partes.push(`${diligencias} diligencia${diligencias === 1 ? "" : "s"}`);
  return partes.join(" · ");
}

export const FASE_UI: Record<Fase, { label: string; hecha: string }> = {
  entrega: { label: "Entrega", hecha: "Entregado" },
  recogida: { label: "Recogida", hecha: "Recogido" },
};

export const ESTADO_FASE_UI: Record<EstadoFase, { label: string; clase: string }> = {
  pendiente: { label: "Pendiente", clase: "bg-slate-500/10 text-slate-700 dark:text-slate-300 ring-slate-400/30" },
  hecha: { label: "Hecha", clase: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-400/30" },
  novedad: { label: "Con novedad", clase: "bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-400/30" },
};

export interface ProgresoRuta {
  entregas: { hechas: number; total: number };
  recogidas: { hechas: number; total: number };
  novedades: number;
  noSePudo: number;
}

export function progresoDeRuta(ruta: Pick<Ruta, "paradas">): ProgresoRuta {
  const p: ProgresoRuta = {
    entregas: { hechas: 0, total: 0 },
    recogidas: { hechas: 0, total: 0 },
    novedades: 0,
    noSePudo: 0,
  };
  for (const parada of ruta.paradas) {
    if (parada.estado === "cancelada") {
      p.noSePudo++;
      continue;
    }
    for (const fase of ["entrega", "recogida"] as const) {
      const datos = parada[fase];
      if (!datos.aplica) continue;
      const cuenta = fase === "entrega" ? p.entregas : p.recogidas;
      cuenta.total++;
      if (datos.estado !== "pendiente") cuenta.hechas++;
      if (datos.estado === "novedad") p.novedades++;
    }
  }
  return p;
}

export interface VisitaRuta {
  at: string;
  desde: string | null;
  cot_id: string;
  codigo: string | null;
  nombre: string;
  que: Fase | "no_se_pudo";
  novedad: boolean;
}

export interface RecorridoRuta {
  visitas: VisitaRuta[];
  finServicios: string | null;
  pendientes: number;
}

export function recorridoDeRuta(ruta: Pick<Ruta, "iniciada_at" | "paradas">): RecorridoRuta {
  const crudas: Omit<VisitaRuta, "desde">[] = [];
  for (const p of ruta.paradas) {
    const nombre = nombreDeParada(p);
    const base = { cot_id: p.cot_id, codigo: p.clase === "diligencia" ? null : p.cot_id, nombre };
    for (const fase of ["entrega", "recogida"] as const) {
      const datos = p[fase];
      if (datos.aplica && datos.estado !== "pendiente" && datos.at) {
        crudas.push({ ...base, at: datos.at, que: fase, novedad: datos.estado === "novedad" });
      }
    }
    if (p.estado === "cancelada" && p.no_se_pudo_at) {
      crudas.push({ ...base, at: p.no_se_pudo_at, que: "no_se_pudo", novedad: false });
    }
  }
  crudas.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  let anterior = ruta.iniciada_at;
  const visitas = crudas.map((v) => {
    const visita = { ...v, desde: anterior };
    anterior = v.at;
    return visita;
  });

  return {
    visitas,
    finServicios: visitas.length ? visitas[visitas.length - 1].at : null,
    pendientes: ruta.paradas.filter((p) => p.estado === "pendiente").length,
  };
}

export function horaEnRuta(iso: string, diaRuta: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = d.toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const hora = d.toLocaleTimeString("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" });
  if (dia === diaRuta) return hora;
  const fecha = d.toLocaleDateString("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short" });
  return `${fecha}, ${hora}`;
}

export function paradaConRegistro(p: Pick<ParadaRuta, "entrega" | "recogida">): boolean {
  return p.entrega.estado !== "pendiente" || p.recogida.estado !== "pendiente";
}

export function formatearHora(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hoy = new Date().toLocaleDateString("es-CO", { timeZone: "America/Bogota" });
  const dia = d.toLocaleDateString("es-CO", { timeZone: "America/Bogota" });
  return d.toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    ...(dia === hoy ? {} : { day: "numeric", month: "short" }),
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatearDuracion(desde: string | null, hasta: string | null = null, ahora: number = Date.now()): string {
  if (!desde) return "";
  const inicio = new Date(desde).getTime();
  const fin = hasta ? new Date(hasta).getTime() : ahora;
  if (!Number.isFinite(inicio) || !Number.isFinite(fin)) return "";
  const minutos = Math.max(0, Math.floor((fin - inicio) / 60_000));
  if (minutos < 1) return "menos de 1 min";
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) {
    const resto = minutos % 60;
    return resto ? `${horas} h ${String(resto).padStart(2, "0")} min` : `${horas} h`;
  }
  const dias = Math.floor(horas / 24);
  const restoHoras = horas % 24;
  return restoHoras ? `${dias} d ${restoHoras} h` : `${dias} d`;
}

export function esUrlSegura(url: string | null | undefined): url is string {
  return !!url && /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/[A-Za-z0-9._-]+\/o\/Rutas%2F/.test(url);
}

export const ESTADO_RUTA_UI: Record<EstadoRuta, { label: string; clase: string }> = {
  planeada: { label: "Planeada", clase: "bg-slate-500/10 text-slate-700 dark:text-slate-300 ring-slate-400/30" },
  en_curso: { label: "En curso", clase: "bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-400/30" },
  completada: { label: "Completada", clase: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-400/30" },
  cancelada: { label: "Cancelada", clase: "bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-rose-400/30" },
};

export const ESTADO_PARADA_UI: Record<EstadoParada, { label: string; clase: string }> = {
  pendiente: { label: "Pendiente", clase: "bg-slate-500/10 text-slate-700 dark:text-slate-300 ring-slate-400/30" },
  completada: { label: "Completada", clase: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-400/30" },
  cancelada: { label: "Cancelada", clase: "bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-rose-400/30" },
};

export function formatearFecha(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "—";
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("es-CO", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatearRango(inicio: string, fin: string | null): string {
  if (!fin) return `desde el ${formatearFecha(inicio)}`;
  if (inicio === fin) return formatearFecha(inicio);
  const corto = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short" });
  const anio = fin.slice(0, 4);
  return `${corto(inicio)} — ${corto(fin)} ${anio}`;
}

export function diasDelRango(inicio: string, fin: string | null): number {
  if (!inicio || !fin) return 0;
  const ms = new Date(`${fin}T12:00:00`).getTime() - new Date(`${inicio}T12:00:00`).getTime();
  return Math.floor(ms / 86400000) + 1;
}

export function formatearDiaLargo(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || "Sin fecha";
  const d = new Date(`${iso}T12:00:00`);
  const mismoAnio = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(mismoAnio ? {} : { year: "numeric" }),
  });
}

export function diaRelativo(iso: string | null): string {
  if (!iso) return "";
  const hoy = hoyISO();
  const desplazar = (dias: number) => {
    const d = new Date(`${hoy}T12:00:00`);
    d.setDate(d.getDate() + dias);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  if (iso === hoy) return "Hoy";
  if (iso === desplazar(1)) return "Mañana";
  if (iso === desplazar(-1)) return "Ayer";
  return "";
}

export function diaEnColombia(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  return `${valor("year")}-${valor("month")}-${valor("day")}`;
}

export function hoyISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dd}`;
}

export function rangoDelMes(ref: Date = new Date()): { desde: string; hasta: string } {
  const y = ref.getFullYear();
  const m = ref.getMonth();
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { desde: fmt(new Date(y, m, 1)), hasta: fmt(new Date(y, m + 1, 0)) };
}

export function rangoDeHoy(): { desde: string; hasta: string } {
  const hoy = hoyISO();
  return { desde: hoy, hasta: hoy };
}

export function rangoDeLaSemana(ref: Date = new Date()): { desde: string; hasta: string } {
  const lunes = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - ((ref.getDay() + 6) % 7));
  const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { desde: fmt(lunes), hasta: fmt(domingo) };
}
