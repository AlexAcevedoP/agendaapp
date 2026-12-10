import type { TipoActivo } from './unidades';

export interface CampoFicha {
  key: string;
  label: string;
  multilinea?: boolean;
  placeholder?: string;
}

export interface SeccionFicha {
  id: string;
  titulo: string;
  tipos: TipoActivo[] | null;
  campos: CampoFicha[];
}

export const SECCIONES_FICHA: SeccionFicha[] = [
  {
    id: 'general',
    titulo: 'Información general del activo',
    tipos: null,
    campos: [
      { key: 'marca', label: 'Marca' },
      { key: 'modelo', label: 'Modelo' },
      { key: 'proveedor', label: 'Proveedor' },
      { key: 'fecha_adquisicion', label: 'Fecha de adquisición', placeholder: 'Ej: 2022 - $ 1.000.000' },
      { key: 'tipo_compra', label: 'Tipo de compra', placeholder: 'Contado, Transferencia, Tarjeta…' },
      { key: 'garantia', label: 'Garantía' },
      { key: 'mantenimiento_sugerido', label: 'Mantenimiento sugerido', placeholder: 'Ej: Cada 3 meses' },
      { key: 'fecha_m_s', label: 'Fecha M.S.' },
      { key: 'ultimo_mantenimiento', label: 'Último mantenimiento' },
      { key: 'observaciones', label: 'Observaciones', multilinea: true, placeholder: 'Notas propias de esta unidad (no se copian)' },
      { key: 'observaciones2', label: 'Observaciones 2', multilinea: true, placeholder: 'Notas propias de esta unidad (no se copian)' },
    ],
  },
  {
    id: 'responsable',
    titulo: 'Responsable',
    tipos: null,
    campos: [
      { key: 'nombre_completo', label: 'Nombre completo' },
      { key: 'cargo', label: 'Cargo' },
      { key: 'fecha_entrega', label: 'Fecha de entrega' },
    ],
  },
  {
    id: 'canasta',
    titulo: 'Especificaciones canasta',
    tipos: ['canasta_sonido'],
    campos: [{ key: 'elementos_canasta', label: 'Elementos de la canasta', multilinea: true }],
  },
  {
    id: 'pantalla',
    titulo: 'Especificaciones pantalla con trípode',
    tipos: ['pantalla_tripode'],
    campos: [
      { key: 'altura_pantalla', label: 'Altura pantalla' },
      { key: 'anchura_pantalla', label: 'Anchura pantalla' },
      { key: 'material_pantalla', label: 'Material pantalla' },
      { key: 'altura_tripode', label: 'Altura trípode' },
      { key: 'anchura_tripode', label: 'Anchura trípode' },
      { key: 'material_tripode', label: 'Material trípode' },
    ],
  },
  {
    id: 'videobeam',
    titulo: 'Especificaciones videobeam con cables',
    tipos: ['videobeam'],
    campos: [
      { key: 'tipo_pantalla', label: 'Tipo de pantalla' },
      { key: 'resolucion', label: 'Resolución' },
      { key: 'luminosidad', label: 'Luminosidad' },
      { key: 'relacion_contraste', label: 'Relación de contraste' },
      { key: 'reproduccion_color', label: 'Reproducción del color' },
      { key: 'metodo_proyeccion', label: 'Método de proyección' },
      { key: 'tamano_imagen', label: 'Tamaño de imagen' },
      { key: 'distacia_proyeccion', label: 'Distancia de proyección' },
      { key: 'relacion_aspecto', label: 'Relación de aspecto óptico' },
      { key: 'relacion_zoom', label: 'Relación de zoom' },
      { key: 'ajuste_zoom', label: 'Ajuste de zoom' },
      { key: 'ajuste_enfoque', label: 'Ajuste de enfoque' },
      { key: 'angulo_trapezoidal', label: 'Ángulo de corrección trapezoidal' },
      { key: 'lente', label: 'Lente' },
      { key: 'nivel_ruido', label: 'Nivel de ruido' },
      { key: 'sistema_sonido', label: 'Sistema de sonido' },
      { key: 'puerto_usb_a', label: 'Compatibilidad puerto USB tipo A' },
      { key: 'puerto_usb_b', label: 'Compatibilidad puerto USB tipo B' },
      { key: 'anchura', label: 'Anchura' },
      { key: 'altura_videobeam', label: 'Altura (sin patas)' },
      { key: 'profundidad', label: 'Profundidad' },
      { key: 'peso', label: 'Peso' },
      { key: 'nota', label: 'Nota' },
      { key: 'observaciones_videobeam', label: 'Observaciones del videobeam', multilinea: true },
    ],
  },
  {
    id: 'lampara',
    titulo: 'Especificaciones de la lámpara',
    tipos: ['videobeam'],
    campos: [
      { key: 'tipo_lampara', label: 'Tipo de lámpara' },
      { key: 'consumo_energia', label: 'Consumo de energía' },
      { key: 'vida_util_lampara', label: 'Vida útil de la lámpara' },
    ],
  },
  {
    id: 'electricas',
    titulo: 'Especificaciones eléctricas',
    tipos: ['videobeam'],
    campos: [
      { key: 'frecuencia_nominal', label: 'Frecuencia nominal' },
      { key: 'fuente_alimentacion', label: 'Fuente de alimentación' },
      { key: 'consumo_energia_videobeam', label: 'Consumo de energía' },
    ],
  },
  {
    id: 'ambientales',
    titulo: 'Especificaciones ambientales',
    tipos: ['videobeam'],
    campos: [
      { key: 'temperatura', label: 'Temperatura' },
      { key: 'humedad', label: 'Humedad' },
      { key: 'rango_altitud', label: 'Rango de altitud de funcionamiento' },
    ],
  },
  {
    id: 'bafle',
    titulo: 'Especificaciones bafle con trípode',
    tipos: ['bafle_tripode'],
    campos: [
      { key: 'descripcion', label: 'Descripción' },
      { key: 'potencia', label: 'Potencia' },
      { key: 'parlante', label: 'Parlante' },
      { key: 'sensibilidad', label: 'Sensibilidad' },
      { key: 'voltaje', label: 'Voltaje' },
      { key: 'dimensiones', label: 'Dimensiones' },
      { key: 'entrada_mic1', label: 'Entrada mic 1' },
      { key: 'entrada_mic2', label: 'Entrada mic 2' },
      { key: 'entrada_line', label: 'Entrada line' },
      { key: 'salida_line', label: 'Salida line' },
      { key: 'panel_led', label: 'Panel LED' },
      { key: 'funciones', label: 'Funciones' },
      { key: 'control_remoto', label: 'Control remoto' },
      { key: 'cable_poder', label: 'Cable de poder' },
      { key: 'tripode', label: 'Trípode' },
      { key: 'dimension_tripode', label: 'Dimensión trípode' },
      { key: 'soporte_microfono', label: 'Soporte micrófono' },
      { key: 'dimensiones_soporte', label: 'Dimensiones soporte micrófono' },
    ],
  },
  {
    id: 'tula',
    titulo: 'Especificaciones tula',
    tipos: ['tula_cables'],
    campos: [
      { key: 'extensiones', label: 'Extensiones' },
      { key: 'cable_xlr', label: 'Cables XLR' },
      { key: 'regleta_larga', label: 'Regleta larga' },
      { key: 'regleta_corta', label: 'Regleta corta' },
      { key: 'onservaciones_tula', label: 'Observaciones de la tula', multilinea: true },
    ],
  },
];

export const CAMPOS_FICHA_OBLIGATORIOS = ['marca', 'modelo', 'fecha_adquisicion'] as const;

export const MAX_LARGO_CAMPO_FICHA = 5000;

export const CAMPOS_NO_COPIABLES = new Set([
  'fecha_adquisicion',
  'fecha_m_s',
  'ultimo_mantenimiento',
  'fecha_entrega',
  'observaciones',
  'observaciones2',
  'onservaciones_tula',
]);

export const CAMPOS_SIN_ATAJOS = new Set(['fecha_adquisicion', 'fecha_m_s', 'ultimo_mantenimiento']);

export const CAMPOS_HABITUALES = ['nombre_completo', 'cargo'] as const;

export interface ValorFrecuente {
  valor: string;
  unidades: number;
}

export interface FuenteModelo {
  id: string;
  nombre: string;
  campos: Record<string, string>;
}

export interface ModeloFrecuente {
  clave: string;
  etiqueta: string;
  unidades: number;
  fuentes: FuenteModelo[];
}

const VALORES_VACIOS = new Set(['', 'n/a', 'na', 'n7a', 'no aplica', '-', 'ninguno']);

export function normalizarTexto(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function etiquetaModelo(campos: Record<string, string | undefined>): string {
  const partes = [campos.marca, campos.modelo]
    .map((p) => (p ?? '').replace(/\s+/g, ' ').trim())
    .filter((p) => !VALORES_VACIOS.has(normalizarTexto(p)));
  if (partes.length === 2) {
    const [a, b] = partes.map(claveTexto);
    if (a.includes(b)) return partes[0];
    if (b.includes(a)) return partes[1];
  }
  return partes.join(' · ');
}

export function claveTexto(v: string): string {
  return normalizarTexto(v).replace(/[^a-z0-9]/g, '');
}

export interface SugerenciasFicha {
  tipoActivo: TipoActivo;
  modelos: ModeloFrecuente[];
  valores: Record<string, ValorFrecuente[]>;
  habituales: Record<string, string>;
}

export function seccionesDeTipo(tipo: TipoActivo): SeccionFicha[] {
  return SECCIONES_FICHA.filter((s) => !s.tipos || s.tipos.includes(tipo));
}

export function camposDeTipo(tipo: TipoActivo): CampoFicha[] {
  return seccionesDeTipo(tipo).flatMap((s) => s.campos);
}

export function etiquetaCampo(key: string): string {
  for (const s of SECCIONES_FICHA) {
    const c = s.campos.find((x) => x.key === key);
    if (c) return c.label;
  }
  return key.replace(/_/g, ' ');
}

export interface FichaEquipo {
  unidadId: string;
  tipoActivo: TipoActivo;
  campos: Record<string, string>;
  origen: 'joget' | 'app';
  jogetId: string | null;
  migradoEn: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

