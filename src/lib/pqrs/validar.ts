import {
  claveDesdeTexto,
  esColorFormulario,
  esTipoCampo,
  LIMITES,
  TIPOS_CON_OPCIONES,
  type ColorFormulario,
  type TipoCampo,
} from "./tipos";
import { esIconoPqrs, type IconoPqrs } from "./iconos";

export interface CampoEntrada {
  id: number | null;
  etiqueta: string;
  icono: IconoPqrs | null;
  tipo: TipoCampo;
  placeholder: string | null;
  ayuda: string | null;
  opciones: string[];
  requerido: boolean;
  ocultarAnonimo: boolean;
  marcaUrgente: boolean;
  activo: boolean;
}

export interface FormularioEntrada {
  nombre: string;
  descripcion: string | null;
  icono: IconoPqrs | null;
  color: ColorFormulario;
  permiteAnonimo: boolean;
  activo: boolean;
  campos: CampoEntrada[];
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string };

const texto = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const textoONulo = (v: unknown): string | null => texto(v) || null;
const booleano = (v: unknown, porDefecto: boolean): boolean => (typeof v === "boolean" ? v : porDefecto);

function leerIcono(v: unknown): IconoPqrs | null | undefined {
  if (v === null || v === undefined || v === "") return null;
  return esIconoPqrs(v) ? v : undefined;
}

export function validarFormulario(body: unknown): Resultado<FormularioEntrada> {
  const b = (body ?? {}) as Record<string, unknown>;

  const nombre = texto(b.nombre);
  if (!nombre) return { ok: false, error: "El formulario necesita un nombre." };
  if (nombre.length > LIMITES.nombreFormulario) {
    return { ok: false, error: `El nombre admite hasta ${LIMITES.nombreFormulario} caracteres.` };
  }

  const descripcion = textoONulo(b.descripcion);
  if (descripcion && descripcion.length > LIMITES.descripcionFormulario) {
    return { ok: false, error: `La descripción admite hasta ${LIMITES.descripcionFormulario} caracteres.` };
  }

  const icono = leerIcono(b.icono);
  if (icono === undefined) return { ok: false, error: "El ícono no es válido." };

  if (!Array.isArray(b.campos) || b.campos.length === 0) {
    return { ok: false, error: "El formulario necesita al menos un campo." };
  }
  if (b.campos.length > LIMITES.camposPorFormulario) {
    return { ok: false, error: `Un formulario admite hasta ${LIMITES.camposPorFormulario} campos.` };
  }

  const campos: CampoEntrada[] = [];
  for (const [i, raw] of b.campos.entries()) {
    const r = validarCampo(raw, i + 1);
    if (!r.ok) return r;
    campos.push(r.valor);
  }

  const activo = booleano(b.activo, true);
  if (activo && !campos.some((c) => c.activo)) {
    return { ok: false, error: "Un formulario activo necesita al menos un campo visible." };
  }

  const ids = campos.map((c) => c.id).filter((id): id is number => id !== null);
  if (new Set(ids).size !== ids.length) return { ok: false, error: "Hay campos repetidos." };

  return {
    ok: true,
    valor: {
      nombre,
      descripcion,
      icono,
      color: esColorFormulario(b.color) ? b.color : "azul",
      permiteAnonimo: booleano(b.permiteAnonimo, true),
      activo,
      campos,
    },
  };
}

function validarCampo(raw: unknown, posicion: number): Resultado<CampoEntrada> {
  const c = (raw ?? {}) as Record<string, unknown>;
  const donde = `Campo ${posicion}`;

  const etiqueta = texto(c.etiqueta);
  if (!etiqueta) return { ok: false, error: `${donde}: escribe la pregunta o etiqueta.` };
  if (etiqueta.length > LIMITES.etiqueta) {
    return { ok: false, error: `${donde}: la etiqueta admite hasta ${LIMITES.etiqueta} caracteres.` };
  }

  if (!esTipoCampo(c.tipo)) return { ok: false, error: `${donde}: el tipo de campo no es válido.` };
  const tipo = c.tipo;

  const placeholder = textoONulo(c.placeholder);
  if (placeholder && placeholder.length > LIMITES.placeholder) {
    return { ok: false, error: `${donde}: el texto de ejemplo admite hasta ${LIMITES.placeholder} caracteres.` };
  }

  const ayuda = textoONulo(c.ayuda);
  if (ayuda && ayuda.length > LIMITES.ayuda) {
    return { ok: false, error: `${donde}: la ayuda admite hasta ${LIMITES.ayuda} caracteres.` };
  }

  const icono = leerIcono(c.icono);
  if (icono === undefined) return { ok: false, error: `${donde}: el ícono no es válido.` };

  let opciones: string[] = [];
  if (TIPOS_CON_OPCIONES.includes(tipo)) {
    const lista = Array.isArray(c.opciones) ? c.opciones.map(texto).filter(Boolean) : [];
    opciones = [...new Set(lista)];
    if (opciones.length < 2) return { ok: false, error: `${donde} («${etiqueta}»): agrega al menos dos opciones.` };
    if (opciones.length > LIMITES.opcionesPorCampo) {
      return { ok: false, error: `${donde}: admite hasta ${LIMITES.opcionesPorCampo} opciones.` };
    }
    if (opciones.some((o) => o.length > LIMITES.opcion)) {
      return { ok: false, error: `${donde}: cada opción admite hasta ${LIMITES.opcion} caracteres.` };
    }
  }

  const id = typeof c.id === "number" && Number.isInteger(c.id) && c.id > 0 ? c.id : null;

  return {
    ok: true,
    valor: {
      id,
      etiqueta,
      icono,
      tipo,
      placeholder,
      ayuda,
      opciones,
      requerido: booleano(c.requerido, false),
      ocultarAnonimo: booleano(c.ocultarAnonimo, false),
      marcaUrgente: tipo === "si_no" && booleano(c.marcaUrgente, false),
      activo: booleano(c.activo, true),
    },
  };
}

export function claveNueva(texto: string, ocupadas: Set<string>): string {
  const base = claveDesdeTexto(texto);
  let clave = base;
  for (let n = 2; ocupadas.has(clave); n++) clave = `${base.slice(0, 55)}_${n}`;
  ocupadas.add(clave);
  return clave;
}
