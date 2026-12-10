import { claveNueva } from "../pqrs/validar";
import {
  esAnchoHv,
  esEstiloTextoFijo,
  esPrellenadoHv,
  esTipoCampoHv,
  LIMITES_HV,
  TIPOS_CON_LISTA_HV,
  type AnchoHv,
  type EstiloTextoFijo,
  type PrellenadoHv,
  type TipoCampoHv,
} from "./tipos";

export { claveNueva };

export interface CampoHvEntrada {
  id: number | null;
  tipo: TipoCampoHv;
  etiqueta: string;
  ayuda: string | null;
  placeholder: string | null;
  opciones: string[];
  requerido: boolean;
  ancho: AnchoHv;
  prellenar: PrellenadoHv | null;
  bloqueado: boolean;
  estilo: EstiloTextoFijo | null;
  maxFotos: number;
  activo: boolean;
}

export interface FormularioHvEntrada {
  titulo: string;
  descripcion: string | null;
  logoIzquierdo: string | null;
  logoDerecho: string | null;
  activo: boolean;
  campos: CampoHvEntrada[];
}

type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string };

const texto = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const textoONulo = (v: unknown): string | null => texto(v) || null;
const booleano = (v: unknown, porDefecto: boolean) => (typeof v === "boolean" ? v : porDefecto);

function leerLogo(v: unknown, cual: string): Resultado<string | null> {
  if (v === null || v === undefined || v === "") return { ok: true, valor: null };
  if (typeof v !== "string" || !/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v)) {
    return { ok: false, error: `El logo ${cual} debe ser una imagen PNG o JPG.` };
  }
  if (v.length > LIMITES_HV.logoBytes) return { ok: false, error: `El logo ${cual} es demasiado pesado.` };
  return { ok: true, valor: v };
}

export function validarFormularioHv(body: unknown): Resultado<FormularioHvEntrada> {
  const b = (body ?? {}) as Record<string, unknown>;

  const titulo = texto(b.titulo);
  if (!titulo) return { ok: false, error: "La hoja de vida necesita un título." };
  if (titulo.length > LIMITES_HV.titulo) return { ok: false, error: `El título admite hasta ${LIMITES_HV.titulo} caracteres.` };

  const descripcion = textoONulo(b.descripcion);
  if (descripcion && descripcion.length > LIMITES_HV.descripcion) {
    return { ok: false, error: `La descripción admite hasta ${LIMITES_HV.descripcion} caracteres.` };
  }

  const izq = leerLogo(b.logoIzquierdo, "izquierdo");
  if (!izq.ok) return izq;
  const der = leerLogo(b.logoDerecho, "derecho");
  if (!der.ok) return der;

  if (!Array.isArray(b.campos) || b.campos.length === 0) return { ok: false, error: "La hoja de vida necesita al menos un campo." };
  if (b.campos.length > LIMITES_HV.camposPorFormulario) {
    return { ok: false, error: `Una hoja de vida admite hasta ${LIMITES_HV.camposPorFormulario} campos.` };
  }

  const campos: CampoHvEntrada[] = [];
  for (const [i, raw] of b.campos.entries()) {
    const r = validarCampoHv(raw, i + 1);
    if (!r.ok) return r;
    campos.push(r.valor);
  }

  const activo = booleano(b.activo, true);
  if (activo && !campos.some((c) => c.activo && c.tipo !== "seccion" && c.tipo !== "texto_fijo")) {
    return { ok: false, error: "Una hoja de vida activa necesita al menos una pregunta visible." };
  }

  const ids = campos.map((c) => c.id).filter((id): id is number => id !== null);
  if (new Set(ids).size !== ids.length) return { ok: false, error: "Hay campos repetidos." };

  const prellenados = campos.filter((c) => c.activo && c.prellenar).map((c) => c.prellenar);
  const repetido = prellenados.find((p, i) => prellenados.indexOf(p) !== i);
  if (repetido === "cot") return { ok: false, error: "Solo un campo puede llenarse con el número de la COT." };

  return {
    ok: true,
    valor: { titulo, descripcion, logoIzquierdo: izq.valor, logoDerecho: der.valor, activo, campos },
  };
}

function validarCampoHv(raw: unknown, posicion: number): Resultado<CampoHvEntrada> {
  const c = (raw ?? {}) as Record<string, unknown>;
  const donde = `Campo ${posicion}`;

  if (!esTipoCampoHv(c.tipo)) return { ok: false, error: `${donde}: el tipo de campo no es válido.` };
  const tipo = c.tipo;

  const etiqueta = texto(c.etiqueta);
  if (!etiqueta) return { ok: false, error: `${donde}: escribe el texto o la pregunta.` };
  if (etiqueta.length > LIMITES_HV.etiqueta) return { ok: false, error: `${donde}: admite hasta ${LIMITES_HV.etiqueta} caracteres.` };

  const ayuda = textoONulo(c.ayuda);
  if (ayuda && ayuda.length > LIMITES_HV.ayuda) return { ok: false, error: `${donde}: la ayuda admite hasta ${LIMITES_HV.ayuda} caracteres.` };

  const placeholder = textoONulo(c.placeholder);
  if (placeholder && placeholder.length > LIMITES_HV.placeholder) {
    return { ok: false, error: `${donde}: el texto de ejemplo admite hasta ${LIMITES_HV.placeholder} caracteres.` };
  }

  let opciones: string[] = [];
  if (TIPOS_CON_LISTA_HV.includes(tipo)) {
    const lista = Array.isArray(c.opciones) ? c.opciones.map(texto).filter(Boolean) : [];
    opciones = [...new Set(lista)];
    const minimo = tipo === "matriz_si_no" ? 1 : 2;
    if (opciones.length < minimo) {
      return {
        ok: false,
        error: tipo === "matriz_si_no" ? `${donde} («${etiqueta}»): agrega al menos una fila.` : `${donde} («${etiqueta}»): agrega al menos dos opciones.`,
      };
    }
    if (opciones.length > LIMITES_HV.opcionesPorCampo) return { ok: false, error: `${donde}: admite hasta ${LIMITES_HV.opcionesPorCampo} filas u opciones.` };
    if (opciones.some((o) => o.length > LIMITES_HV.opcion)) return { ok: false, error: `${donde}: cada fila u opción admite hasta ${LIMITES_HV.opcion} caracteres.` };
  }

  let maxFotos = 1;
  if (tipo === "imagen" && c.maxFotos !== undefined && c.maxFotos !== null) {
    if (typeof c.maxFotos !== "number" || !Number.isInteger(c.maxFotos) || c.maxFotos < 1 || c.maxFotos > LIMITES_HV.fotosPorCampo) {
      return { ok: false, error: `${donde} («${etiqueta}»): las fotos permitidas van de 1 a ${LIMITES_HV.fotosPorCampo}.` };
    }
    maxFotos = c.maxFotos;
  }

  const esPregunta = tipo !== "seccion" && tipo !== "texto_fijo";
  const prellenar = esPregunta && esPrellenadoHv(c.prellenar) ? c.prellenar : null;
  const id = typeof c.id === "number" && Number.isInteger(c.id) && c.id > 0 ? c.id : null;

  return {
    ok: true,
    valor: {
      id,
      tipo,
      etiqueta,
      ayuda,
      placeholder: esPregunta ? placeholder : null,
      opciones,
      requerido: esPregunta && booleano(c.requerido, false),
      ancho: esPregunta && tipo !== "matriz_si_no" && esAnchoHv(c.ancho) ? c.ancho : "completo",
      prellenar,
      bloqueado: prellenar !== null && booleano(c.bloqueado, false),
      estilo: tipo === "texto_fijo" ? (esEstiloTextoFijo(c.estilo) ? c.estilo : "nota") : null,
      maxFotos,
      activo: booleano(c.activo, true),
    },
  };
}
