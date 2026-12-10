import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { COL_UNIDADES } from '@/lib/inventario-grupos';
import { COL_FICHAS } from '@/lib/inventario-fichas';
import {
  CAMPOS_HABITUALES,
  CAMPOS_NO_COPIABLES,
  camposDeTipo,
  claveTexto,
  etiquetaModelo,
  normalizarTexto,
  type FuenteModelo,
  type ModeloFrecuente,
  type SugerenciasFicha,
  type ValorFrecuente,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/ficha';
import type { TipoActivo } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';

const MAX_VALORES = 6;
const MAX_MODELOS = 8;
const FUENTES_POR_MODELO = 2;

function limpio(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
}

interface Candidata extends FuenteModelo {
  llenos: number;
  orden: number;
}

class Conteo {
  private grupos = new Map<string, { total: number; formas: Map<string, number> }>();

  sumar(valor: string) {
    const clave = normalizarTexto(valor);
    const g = this.grupos.get(clave) ?? { total: 0, formas: new Map() };
    g.total++;
    g.formas.set(valor, (g.formas.get(valor) ?? 0) + 1);
    this.grupos.set(clave, g);
  }

  ordenados(): ValorFrecuente[] {
    return [...this.grupos.values()]
      .map((g) => ({
        valor: [...g.formas.entries()].sort((a, b) => b[1] - a[1])[0][0],
        unidades: g.total,
      }))
      .sort((a, b) => b.unidades - a.unidades || a.valor.localeCompare(b.valor, 'es'));
  }

  get llenos(): number {
    let n = 0;
    for (const g of this.grupos.values()) n += g.total;
    return n;
  }
}

function marcaDeTiempo(v: unknown): number {
  const f = (v as { toMillis?: () => number } | null)?.toMillis?.();
  return typeof f === 'number' ? f : 0;
}

export async function sugerenciasFicha(tipo: TipoActivo): Promise<SugerenciasFicha> {
  const unidades = await appagendaDb.collection(COL_UNIDADES).where('tipoActivo', '==', tipo).get();
  const vacio: SugerenciasFicha = { tipoActivo: tipo, modelos: [], valores: {}, habituales: {} };
  if (unidades.empty) return vacio;

  const fichas = await appagendaDb.getAll(...unidades.docs.map((u) => appagendaDb.collection(COL_FICHAS).doc(u.id)));
  const unidadPorId = new Map(unidades.docs.map((u) => [u.id, u]));
  const campos = camposDeTipo(tipo);
  const conteos = new Map(campos.filter((c) => !c.multilinea).map((c) => [c.key, new Conteo()]));
  const habituales = new Map<string, Conteo>(CAMPOS_HABITUALES.map((k) => [k, new Conteo()]));
  const modelos = new Map<string, { etiqueta: string; unidades: number; candidatas: Candidata[] }>();

  for (const ficha of fichas) {
    if (!ficha.exists) continue;
    const unidad = unidadPorId.get(ficha.id);
    if (!unidad) continue;
    const crudos = (ficha.get('campos') ?? {}) as Record<string, unknown>;
    const valores: Record<string, string> = {};
    for (const c of campos) {
      const v = limpio(crudos[c.key]);
      if (!v) continue;
      valores[c.key] = v;
      conteos.get(c.key)?.sumar(v);
      habituales.get(c.key)?.sumar(v);
    }

    const etiqueta = etiquetaModelo(valores);
    if (!etiqueta) continue;
    const clave = claveTexto(etiqueta);
    const m = modelos.get(clave) ?? { etiqueta, unidades: 0, candidatas: [] };
    m.unidades++;
    if (unidad.get('estado') !== 'dado_de_baja') {
      const copiables = Object.fromEntries(Object.entries(valores).filter(([k]) => !CAMPOS_NO_COPIABLES.has(k)));
      m.candidatas.push({
        id: ficha.id,
        nombre: limpio(unidad.get('nombre')) || ficha.id,
        campos: copiables,
        llenos: Object.keys(copiables).length,
        orden: Math.max(marcaDeTiempo(ficha.get('updatedAt')), marcaDeTiempo(unidad.get('updatedAt'))),
      });
    }
    modelos.set(clave, m);
  }

  const valores: Record<string, ValorFrecuente[]> = {};
  for (const [key, conteo] of conteos) {
    const lista = conteo.ordenados().slice(0, MAX_VALORES);
    if (lista.length) valores[key] = lista;
  }

  const fijos: Record<string, string> = {};
  for (const [key, conteo] of habituales) {
    const [primero] = conteo.ordenados();
    if (primero && primero.unidades >= 3 && primero.unidades / conteo.llenos >= 0.6) fijos[key] = primero.valor;
  }

  const frecuentes: ModeloFrecuente[] = [...modelos.entries()]
    .filter(([, m]) => m.unidades >= 2 && m.candidatas.length > 0)
    .sort(([, a], [, b]) => b.unidades - a.unidades)
    .slice(0, MAX_MODELOS)
    .map(([clave, m]) => ({
      clave,
      etiqueta: m.etiqueta,
      unidades: m.unidades,
      fuentes: m.candidatas
        .sort((a, b) => b.llenos - a.llenos || b.orden - a.orden)
        .slice(0, FUENTES_POR_MODELO)
        .map(({ id, nombre, campos }) => ({ id, nombre, campos })),
    }));

  return { tipoActivo: tipo, modelos: frecuentes, valores, habituales: fijos };
}
