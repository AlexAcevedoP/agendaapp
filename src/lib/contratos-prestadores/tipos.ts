export const TIPOS_BLOQUE = ["titulo", "dato", "parrafo", "firma"] as const;
export type TipoBloque = (typeof TIPOS_BLOQUE)[number];

export const TIPO_BLOQUE_UI: Record<TipoBloque, { label: string; ayuda: string }> = {
  titulo: { label: "Título", ayuda: "Centrado y en negrita." },
  dato: { label: "Casilla de la tabla", ayuda: "Rótulo arriba y dato abajo. Las casillas seguidas forman la tabla." },
  parrafo: { label: "Párrafo", ayuda: "Texto justificado: la presentación de las partes, cada cláusula, el cierre." },
  firma: { label: "Firma", ayuda: "Línea para firmar con los datos debajo." },
};

export const TIPOS_CAMPO = ["texto", "numero", "fecha", "firma"] as const;
export type TipoCampo = (typeof TIPOS_CAMPO)[number];

export const TIPO_CAMPO_UI: Record<TipoCampo, string> = {
  texto: "Texto",
  numero: "Número",
  fecha: "Fecha",
  firma: "Firma (la dibuja)",
};

/** La regla del contrato por año arranca en 2027: en 2026 los prestadores siguen subiendo el contrato como siempre. */
export const PRIMER_ANIO_CONTRATO = 2027;

export const LIMITES_CONTRATO = {
  nombre: 160,
  descripcion: 500,
  bloques: 150,
  texto: 6000,
  etiqueta: 200,
  campos: 30,
  etiquetaCampo: 120,
  ayuda: 300,
  plantillas: 30,
  anioMinimo: PRIMER_ANIO_CONTRATO,
  anioMaximo: 2100,
} as const;

/** Un dato que llena el prestador. La clave sale del nombre al crearlo y no cambia: el texto la usa como {{clave}}. */
export interface CampoContrato {
  clave: string;
  etiqueta: string;
  tipo: TipoCampo;
  requerido: boolean;
  ayuda: string | null;
}

export interface BloqueContrato {
  tipo: TipoBloque;
  /** Con **negrita**, ++subrayado++ y {{clave}}. En una firma, los renglones debajo de la línea. */
  texto: string;
  /** Solo casillas: el rótulo de arriba. */
  etiqueta: string | null;
  /** Casillas y firmas: dos de media columna seguidas van lado a lado. */
  ancho: "completo" | "medio";
  /** Solo firmas: el dato de tipo firma que va sobre la línea. */
  firma: string | null;
}

export interface PlantillaContrato {
  id: number;
  nombre: string;
  /** El año en que lo firman los prestadores. Solo uno habilitado (activo) por año. */
  anio: number;
  descripcion: string | null;
  activo: boolean;
  bloques: BloqueContrato[];
  campos: CampoContrato[];
  updatedAt: string | null;
  updatedBy: string | null;
}

export type PlantillaContratoEntrada = Pick<PlantillaContrato, "nombre" | "anio" | "descripcion" | "activo" | "bloques" | "campos">;

export const esTipoBloque = (v: unknown): v is TipoBloque => typeof v === "string" && (TIPOS_BLOQUE as readonly string[]).includes(v);
export const esTipoCampo = (v: unknown): v is TipoCampo => typeof v === "string" && (TIPOS_CAMPO as readonly string[]).includes(v);
