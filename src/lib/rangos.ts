/**
 * Rangos de los prestadores: niveles según cuántos servicios llevan.
 * Se configuran en Contactos Prestadores › Rangos y se ven en el header de
 * Prestadores. La MISMA regla está en Prestadores
 * (`backend/src/pp-rango/utils/rango-utils.ts`): si cambia aquí, cambia allá.
 */

export interface NivelRango {
  nombre: string;
  /** Servicios mínimos para estar en este nivel. El primero siempre es 0. */
  desde: number;
  /** `#rrggbb`. */
  color: string;
}

/** Los niveles mientras nadie los haya guardado. */
export const NIVELES_INICIALES: NivelRango[] = [
  { nombre: "Bronce", desde: 0, color: "#a16207" },
  { nombre: "Plata", desde: 25, color: "#64748b" },
  { nombre: "Oro", desde: 75, color: "#ca8a04" },
  { nombre: "Platino", desde: 150, color: "#0e7490" },
  { nombre: "Diamante", desde: 300, color: "#7c3aed" },
];

export const MAX_NIVELES = 12;
export const MAX_NOMBRE_NIVEL = 24;
export const MAX_DESDE = 99_999;

/**
 * Desde cuándo las cuentas de cobro aprobadas suman servicios solas (hora de
 * Colombia, como `dateCreated`). Es el momento de la migración de Talento
 * Humano: el número de «Servicios» que se trajo de allá es la base y lo de
 * después se cuenta aquí, sin repetir.
 */
export const SERVICIOS_AUTOMATICOS_DESDE = "2026-11-10 16:50:00";

/** Índice del nivel en que queda alguien con `servicios`. Los niveles van ordenados por `desde`. */
export function indiceNivel(niveles: readonly NivelRango[], servicios: number): number {
  let k = 0;
  for (let i = 0; i < niveles.length; i++) if (servicios >= niveles[i].desde) k = i;
  return k;
}

export interface ProgresoRango {
  nivel: NivelRango;
  indice: number;
  siguiente: NivelRango | null;
  /** 0–100 dentro del nivel actual; 100 en el último. */
  porcentaje: number;
  /** Servicios que faltan para el siguiente; 0 en el último. */
  faltan: number;
}

export function progresoRango(niveles: readonly NivelRango[], servicios: number): ProgresoRango {
  const lista = niveles.length > 0 ? niveles : NIVELES_INICIALES;
  const indice = indiceNivel(lista, servicios);
  const nivel = lista[indice];
  const siguiente = lista[indice + 1] ?? null;
  if (!siguiente) return { nivel, indice, siguiente, porcentaje: 100, faltan: 0 };
  const tramo = siguiente.desde - nivel.desde;
  const porcentaje = Math.round(Math.max(0, Math.min(1, (servicios - nivel.desde) / tramo)) * 100);
  return { nivel, indice, siguiente, porcentaje, faltan: Math.max(0, siguiente.desde - servicios) };
}

const COLOR = /^#[0-9a-f]{6}$/i;

/**
 * Revisa los niveles que llegan para guardar. Devuelve la lista limpia o el
 * primer error, en palabras para la pantalla.
 */
export function validarNiveles(crudo: unknown): { niveles: NivelRango[] } | { error: string } {
  if (!Array.isArray(crudo) || crudo.length === 0) return { error: "Tiene que haber al menos un nivel." };
  if (crudo.length > MAX_NIVELES) return { error: `Máximo ${MAX_NIVELES} niveles.` };
  const niveles: NivelRango[] = [];
  for (let i = 0; i < crudo.length; i++) {
    const n = crudo[i] as Partial<NivelRango> | null;
    const nombre = typeof n?.nombre === "string" ? n.nombre.trim().replace(/\s+/g, " ") : "";
    if (!nombre) return { error: `El nivel ${i + 1} no tiene nombre.` };
    if (nombre.length > MAX_NOMBRE_NIVEL) return { error: `El nombre del nivel ${i + 1} es muy largo.` };
    if (niveles.some((o) => o.nombre.toLowerCase() === nombre.toLowerCase())) {
      return { error: `Hay dos niveles llamados «${nombre}».` };
    }
    const desde = i === 0 ? 0 : Number(n?.desde);
    if (!Number.isInteger(desde) || desde < 0 || desde > MAX_DESDE) {
      return { error: `Los servicios del nivel «${nombre}» deben ser un número entero.` };
    }
    if (i > 0 && desde <= niveles[i - 1].desde) {
      return { error: `«${nombre}» debe empezar en más de ${niveles[i - 1].desde} servicios.` };
    }
    const color = typeof n?.color === "string" ? n.color.trim().toLowerCase() : "";
    if (!COLOR.test(color)) return { error: `El color del nivel «${nombre}» no es válido.` };
    niveles.push({ nombre, desde, color });
  }
  return { niveles };
}

/** Lo que un prestador lleva: la base escrita a mano más lo que se contó solo. */
export function serviciosTotales(p: { servicios: number; servicios_auto: number }): number {
  return p.servicios + p.servicios_auto;
}

/** «#rrggbb» con transparencia, para el fondo de la insignia. */
export function colorSuave(hex: string, alfa = 0.14): string {
  const h = COLOR.test(hex) ? hex.slice(1) : "71717a";
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${alfa})`;
}
