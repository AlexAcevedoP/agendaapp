/**
 * Dotación de los prestadores presenciales: el chaleco y la camisa que tiene
 * cada uno, lo que vale esa dotación y lo que ya se le descontó. Incluye el
 * inventario de chalecos y de camisas.
 *
 * Vino de Talento Humano (Prestadores → Presencial e Inventario). Cada
 * registro se enlaza con un contacto de «Contactos Prestadores»: ese enlace es
 * el que después permite descontar la dotación de sus cuentas de cobro.
 *
 * Este archivo no toca la base: lo usan la pantalla y el servidor.
 */

export const TALLAS = ["XS", "S", "M", "L", "XL", "XXL"] as const;
export const FALTA_CAMISA = "FALTA CAMISA";
export const TALLAS_CAMISA = [...TALLAS, FALTA_CAMISA] as const;

export const ROLES_PRESTADOR = ["presencial", "virtual", "actas", "bolso"] as const;
export type RolPrestador = (typeof ROLES_PRESTADOR)[number];

export const DISCIPLINARIO = {
  periodo_observacion: "Periodo de observación",
  segundo_llamado: "Segundo llamado",
  bloqueo_definitivo: "Bloqueo definitivo",
} as const;
export type EstadoDisciplinario = keyof typeof DISCIPLINARIO;

/**
 * Cómo quedó enlazado el registro con su contacto:
 * - `automatico`: el nombre coincidía exacto con un único contacto.
 * - `confirmado`: una persona escogió el contacto.
 * - `pendiente`: todavía no tiene contacto; hay que confirmarlo a mano.
 */
export type Vinculo = "automatico" | "confirmado" | "pendiente";

export const MAX_VALOR_DOTACION = 5_000_000;
export const MAX_SERVICIOS = 9_999;
export const MAX_NOTA_DESCUENTO = 255;
export const MAX_CUENTA_COBRO = 50;

export interface ContactoDotacion {
  id: string;
  nombre: string;
  documento: string | null;
  /** El contacto está en la papelera. */
  eliminado?: boolean;
}

export interface CandidatoContacto extends ContactoDotacion {
  /** Por qué se sugiere, en palabras. */
  motivo: string;
  /** Cuentas de cobro que tiene en appAgenda: ayuda a reconocer al prestador. */
  cuentas: number;
  esPrestador: boolean;
  /** Ya tiene dotación con otro registro: no se puede escoger. */
  ocupadoPor: string | null;
}

/**
 * De dónde salió un descuento:
 * - `talentohumano`: venía en la migración.
 * - `manual`: lo escribió una persona en Dotación.
 * - `automatico`: lo puso el sistema al aprobarse una cuenta de cobro que traía
 *   algo en «Retener / Descontar». Sigue a esa cuenta: si se desaprueba o le
 *   cambian la retención, se anula solo (y se vuelve a poner con el valor nuevo).
 */
export type OrigenDescuento = "talentohumano" | "manual" | "automatico";

/** Por qué se anuló un descuento. */
export const MOTIVO_ANULACION = {
  manual: "Lo anuló una persona",
  "cuenta-desaprobada": "La cuenta de cobro se desaprobó",
  "retencion-cambiada": "Cambió lo retenido en la cuenta de cobro",
} as const;
export type MotivoAnulacion = keyof typeof MOTIVO_ANULACION;

export interface DescuentoDotacion {
  id: number;
  valor: number;
  /** La cuenta de cobro de donde salió (p. ej. CC-1903). Puede estar vacío en los viejos. */
  cuenta_cobro: string;
  origen: OrigenDescuento;
  nota: string | null;
  /** ISO UTC. */
  creado_at: string;
  creado_por_nombre: string | null;
  /** Solo en los automáticos: lo que la cuenta tenía en «Retener / Descontar». */
  retenido: number | null;
  /** ISO UTC. Con valor, el descuento ya no cuenta. */
  anulado_at: string | null;
  anulado_motivo: MotivoAnulacion | null;
  anulado_por_nombre: string | null;
}

/** Los descuentos que sí cuentan (los anulados quedan solo como historia). */
export function descuentosVigentes(descuentos: DescuentoDotacion[]): DescuentoDotacion[] {
  return descuentos.filter((d) => !d.anulado_at);
}

/**
 * Los descuentos vigentes, del más viejo al más nuevo, cada uno con lo que el
 * prestador quedó debiendo después de él. El último siempre da la deuda de hoy.
 */
export function descuentosConSaldo(
  valorTotal: number,
  descuentos: DescuentoDotacion[]
): { descuento: DescuentoDotacion; saldo: number }[] {
  let descontado = 0;
  return descuentosVigentes(descuentos).map((descuento) => {
    descontado += descuento.valor;
    return { descuento, saldo: Math.max(0, valorTotal - descontado) };
  });
}

/**
 * Cuánto de lo retenido en una cuenta de cobro se le abona a la dotación:
 * solo si la cuenta está aprobada, y nunca más de lo que el prestador debe.
 * Lo que se retenga por encima del saldo es por otra cosa, no por dotación.
 */
export function abonoDeCuenta(e: {
  aprobada: boolean;
  /** Lo que la cuenta tiene en «Retener / Descontar». */
  retenido: number;
  valorTotal: number;
  /** Lo ya descontado, sin contar lo que esta misma cuenta haya abonado antes. */
  descontadoSinEstaCuenta: number;
}): number {
  if (!e.aprobada || !(e.retenido > 0)) return 0;
  const saldo = Math.max(0, e.valorTotal - e.descontadoSinEstaCuenta);
  return Math.min(Math.trunc(e.retenido), saldo);
}

/** Lo que la pantalla de una cuenta de cobro necesita saber de la dotación de su prestador. */
export interface DotacionDeCuenta {
  dotacionId: number;
  nombre: string;
  valorTotal: number;
  /** Lo que debe hoy, ya contando lo que esta cuenta le abonó. */
  saldo: number;
  /** Lo que esta cuenta le abonó a la dotación (0 si nada). */
  abonado: number;
  /** Lo que la cuenta tenía retenido cuando se hizo ese abono. */
  retenido: number | null;
  /** Ya hay un descuento de esta cuenta puesto a mano: el automático no lo toca. */
  registradoAMano: number | null;
  /** La cuenta ya existía cuando empezó el abono automático: no suma sola. */
  anterior: boolean;
}

/** Lo que pasó con la dotación al guardar un cambio en una cuenta de cobro. */
export interface ResultadoAbono {
  dotacionId: number;
  nombre: string;
  /** Lo que esta cuenta abonaba antes del cambio. */
  antes: number;
  /** Lo que abona ahora. */
  ahora: number;
  saldo: number;
}

export interface PrestadorDotacion {
  id: number;
  /** El nombre como se registró en la dotación (el de Talento Humano si vino de allá). */
  nombre: string;
  contacto: ContactoDotacion | null;
  vinculo: Vinculo;
  /** La base escrita a mano (o traída de Talento Humano). */
  servicios: number;
  /** Los que se contaron solos desde las cuentas de cobro aprobadas (ver `rangos.ts`). */
  servicios_auto: number;
  activo: boolean;
  roles: RolPrestador[];
  talla_chaleco: string;
  numero_chaleco: string;
  /** Solo importa en un inactivo: si ya devolvió el chaleco, el número queda libre. */
  chaleco_devuelto: boolean;
  talla_camisa: string;
  valor_total: number;
  /** Suma de los descuentos vigentes. */
  valor_descontado: number;
  disciplinario: EstadoDisciplinario | "";
  plan_disciplinario_id: number | null;
  descuentos: DescuentoDotacion[];
  /** Solo en los pendientes: contactos que podrían ser esta persona. */
  candidatos?: CandidatoContacto[];
  origen: "talentohumano" | "manual";
}

/** Lo que falta por descontar. Nunca es negativo, aunque se haya descontado de más. */
export function saldoDotacion(p: { valor_total: number; valor_descontado: number }): number {
  return Math.max(0, p.valor_total - p.valor_descontado);
}

export type EstadoPago = "sin-valor" | "pendiente" | "parcial" | "pagada";

export function estadoPago(p: { valor_total: number; valor_descontado: number }): EstadoPago {
  if (p.valor_total <= 0 && p.valor_descontado <= 0) return "sin-valor";
  if (p.valor_descontado >= p.valor_total) return "pagada";
  return p.valor_descontado > 0 ? "parcial" : "pendiente";
}

export interface ResumenDotacion {
  activos: number;
  inactivos: number;
  pendientes: number;
  valorTotal: number;
  descontado: number;
  saldo: number;
  conSaldo: number;
}

export function resumirDotacion(prestadores: PrestadorDotacion[]): ResumenDotacion {
  const r: ResumenDotacion = { activos: 0, inactivos: 0, pendientes: 0, valorTotal: 0, descontado: 0, saldo: 0, conSaldo: 0 };
  for (const p of prestadores) {
    if (p.activo) r.activos += 1;
    else r.inactivos += 1;
    if (p.vinculo === "pendiente") r.pendientes += 1;
    r.valorTotal += p.valor_total;
    r.descontado += p.valor_descontado;
    const saldo = saldoDotacion(p);
    r.saldo += saldo;
    if (saldo > 0) r.conSaldo += 1;
  }
  return r;
}

// ─── Chalecos ────────────────────────────────────────────────────────────────

export type GrupoChaleco = "hombres" | "damas" | "general";
export const GRUPOS_CHALECO: readonly GrupoChaleco[] = ["hombres", "damas", "general"];

/** Los chalecos que existen: 1H–32H, 1D–68D y 101–150 sin letra. */
export const POOLS_CHALECO: Record<GrupoChaleco, { desde: number; hasta: number; sufijo: string; nombre: string }> = {
  hombres: { desde: 1, hasta: 32, sufijo: "H", nombre: "Hombres" },
  damas: { desde: 1, hasta: 68, sufijo: "D", nombre: "Damas" },
  general: { desde: 101, hasta: 150, sufijo: "", nombre: "General" },
};

export const TOTAL_CHALECOS = GRUPOS_CHALECO.reduce(
  (s, g) => s + POOLS_CHALECO[g].hasta - POOLS_CHALECO[g].desde + 1,
  0
);

export function normalizarChaleco(texto: unknown): string {
  return String(texto ?? "").replace(/\s+/g, "").toUpperCase();
}

export interface ChalecoParseado {
  numero: number;
  grupo: GrupoChaleco;
  etiqueta: string;
}

/** «12H» → hombres, «7D» → damas, «104» → general. Cualquier otra cosa no es un número de chaleco. */
export function parsearChaleco(texto: unknown): ChalecoParseado | null {
  const m = normalizarChaleco(texto).match(/^(\d{1,4})([HD])?$/);
  if (!m) return null;
  const numero = Number(m[1]);
  const grupo: GrupoChaleco = m[2] === "H" ? "hombres" : m[2] === "D" ? "damas" : "general";
  return { numero, grupo, etiqueta: `${numero}${m[2] ?? ""}` };
}

/**
 * Para los buscadores: si lo que se escribió es un número de chaleco («12»,
 * «12h»), dice si este chaleco es ese. «12» sirve para 12H, 12D y 12. Devuelve
 * `null` cuando lo escrito no es un número de chaleco (entonces se busca por nombre).
 */
export function coincideChaleco(busqueda: string, numeroChaleco: string): boolean | null {
  const buscado = normalizarChaleco(busqueda).match(/^(\d{1,4})([HD])?$/);
  if (!buscado) return null;
  const chaleco = parsearChaleco(numeroChaleco);
  if (!chaleco || chaleco.numero !== Number(buscado[1])) return false;
  return !buscado[2] || chaleco.etiqueta.endsWith(buscado[2]);
}

/** Un chaleco cuenta como ocupado mientras lo tenga un activo, o un inactivo que no lo ha devuelto. */
export function chalecoVigente(p: { numero_chaleco: string; activo: boolean; chaleco_devuelto: boolean }): boolean {
  return !!p.numero_chaleco && (p.activo || !p.chaleco_devuelto);
}

export interface ChalecoAsignado extends ChalecoParseado {
  talla: string;
  prestadorId: number;
  nombre: string;
  activo: boolean;
  /** El mismo número lo tiene otro prestador. */
  repetido: boolean;
  fueraDeRango: boolean;
}

export interface InventarioGrupo {
  grupo: GrupoChaleco;
  nombre: string;
  total: number;
  asignados: ChalecoAsignado[];
  libres: string[];
}

export interface InventarioChalecos {
  grupos: Record<GrupoChaleco, InventarioGrupo>;
  total: number;
  asignados: number;
  libres: number;
  /** Etiquetas que tienen dos o más prestadores a la vez. */
  repetidos: string[];
}

type ConChaleco = Pick<
  PrestadorDotacion,
  "id" | "nombre" | "activo" | "numero_chaleco" | "talla_chaleco" | "chaleco_devuelto"
>;

export function inventarioChalecos(prestadores: ConChaleco[]): InventarioChalecos {
  const grupos = {} as Record<GrupoChaleco, InventarioGrupo>;
  for (const g of GRUPOS_CHALECO) {
    const pool = POOLS_CHALECO[g];
    grupos[g] = { grupo: g, nombre: pool.nombre, total: pool.hasta - pool.desde + 1, asignados: [], libres: [] };
  }

  const veces = new Map<string, number>();
  const vigentes = prestadores.filter(chalecoVigente);
  for (const p of vigentes) {
    const clave = normalizarChaleco(p.numero_chaleco);
    veces.set(clave, (veces.get(clave) ?? 0) + 1);
  }

  for (const p of vigentes) {
    const clave = normalizarChaleco(p.numero_chaleco);
    const parseado = parsearChaleco(clave) ?? { numero: 0, grupo: "general" as const, etiqueta: clave };
    const pool = POOLS_CHALECO[parseado.grupo];
    grupos[parseado.grupo].asignados.push({
      ...parseado,
      talla: p.talla_chaleco,
      prestadorId: p.id,
      nombre: p.nombre,
      activo: p.activo,
      repetido: (veces.get(clave) ?? 0) > 1,
      fueraDeRango: parseado.numero < pool.desde || parseado.numero > pool.hasta,
    });
  }

  let asignados = 0;
  let libres = 0;
  for (const g of GRUPOS_CHALECO) {
    const pool = POOLS_CHALECO[g];
    const grupo = grupos[g];
    grupo.asignados.sort((a, b) => a.numero - b.numero || a.nombre.localeCompare(b.nombre, "es"));
    const ocupados = new Set(grupo.asignados.map((a) => a.numero));
    for (let n = pool.desde; n <= pool.hasta; n++) {
      if (!ocupados.has(n)) grupo.libres.push(`${n}${pool.sufijo}`);
    }
    asignados += grupo.asignados.length;
    libres += grupo.libres.length;
  }

  const repetidos = [...veces].filter(([, n]) => n > 1).map(([clave]) => clave);
  return { grupos, total: TOTAL_CHALECOS, asignados, libres, repetidos };
}

// ─── Camisas ─────────────────────────────────────────────────────────────────

export const TALLAS_INVENTARIO_CAMISAS = [
  "XS MUJER", "S MUJER", "M MUJER", "L MUJER", "XL MUJER", "XXL MUJER",
  "S HOMBRE", "M HOMBRE", "L HOMBRE", "XL HOMBRE", "XXL HOMBRE",
] as const;

export const ETIQUETAS_REVISION = ["Revisión", "Pedido"] as const;
export type EtiquetaRevision = (typeof ETIQUETAS_REVISION)[number];

export const MAX_NOTAS_REVISION = 500;
export const MAX_CAMISAS_POR_TALLA = 9_999;

export interface ItemCamisas {
  talla: string;
  nuevos: number;
  viejos: number;
}

/** Un conteo de las camisas que hay en bodega, por talla, o un pedido que llegó. */
export interface RevisionCamisas {
  id: number;
  /** AAAA-MM-DD. */
  fecha: string;
  etiqueta: EtiquetaRevision;
  notas: string;
  items: ItemCamisas[];
  /** ISO UTC. */
  creado_at: string;
  creado_por_nombre: string | null;
}

export function totalCamisas(items: ItemCamisas[]): number {
  return items.reduce((s, i) => s + i.nuevos + i.viejos, 0);
}

export interface DatosRevisionCamisas {
  fecha: string;
  etiqueta: EtiquetaRevision;
  notas: string;
  items: ItemCamisas[];
}

export function validarRevisionCamisas(body: unknown): { error: string } | { data: DatosRevisionCamisas } {
  const b = (body ?? {}) as Record<string, unknown>;
  const fecha = typeof b.fecha === "string" ? b.fecha.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(Date.parse(`${fecha}T12:00:00Z`))) {
    return { error: "Escoge la fecha de la revisión." };
  }
  const etiqueta = ETIQUETAS_REVISION.find((e) => e === b.etiqueta);
  if (!etiqueta) return { error: "La etiqueta debe ser Revisión o Pedido." };
  const notas = typeof b.notas === "string" ? b.notas.trim() : "";
  if (notas.length > MAX_NOTAS_REVISION) return { error: `Las notas admiten hasta ${MAX_NOTAS_REVISION} caracteres.` };

  const recibidos = Array.isArray(b.items) ? (b.items as Record<string, unknown>[]) : [];
  const items: ItemCamisas[] = [];
  for (const talla of TALLAS_INVENTARIO_CAMISAS) {
    const fila = recibidos.find((r) => r && r.talla === talla);
    const nuevos = enteroNoNegativo(fila?.nuevos);
    const viejos = enteroNoNegativo(fila?.viejos);
    if (nuevos === null || viejos === null || nuevos > MAX_CAMISAS_POR_TALLA || viejos > MAX_CAMISAS_POR_TALLA) {
      return { error: `Revisa las cantidades de ${talla}: deben ser números enteros.` };
    }
    items.push({ talla, nuevos, viejos });
  }
  if (totalCamisas(items) === 0) return { error: "Escribe al menos una cantidad." };
  return { data: { fecha, etiqueta, notas, items } };
}

// ─── Lo que se puede editar de un prestador ──────────────────────────────────

export interface CamposDotacion {
  servicios: number;
  activo: boolean;
  talla_chaleco: string;
  numero_chaleco: string;
  chaleco_devuelto: boolean;
  talla_camisa: string;
  valor_total: number;
}

function enteroNoNegativo(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return 0;
  const n = typeof v === "number" ? v : Number(String(v).trim());
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/**
 * Revisa los campos que llegan para guardar. Solo valida los que vienen: lo
 * que no se manda, no se toca.
 */
export function validarCamposDotacion(body: unknown): { error: string } | { data: Partial<CamposDotacion> } {
  const b = (body ?? {}) as Record<string, unknown>;
  const data: Partial<CamposDotacion> = {};

  if ("servicios" in b) {
    const n = enteroNoNegativo(b.servicios);
    if (n === null || n > MAX_SERVICIOS) return { error: "Los servicios deben ser un número entero." };
    data.servicios = n;
  }
  if ("activo" in b) {
    if (typeof b.activo !== "boolean") return { error: "Indica si el prestador está activo o inactivo." };
    data.activo = b.activo;
  }
  if ("chaleco_devuelto" in b) {
    if (typeof b.chaleco_devuelto !== "boolean") return { error: "Indica si devolvió el chaleco." };
    data.chaleco_devuelto = b.chaleco_devuelto;
  }
  if ("numero_chaleco" in b) {
    const texto = normalizarChaleco(b.numero_chaleco);
    if (texto && !parsearChaleco(texto)) {
      return { error: "El número de chaleco es un número con H o D al final (12H, 7D) o solo el número (104)." };
    }
    data.numero_chaleco = texto ? parsearChaleco(texto)!.etiqueta : "";
  }
  if ("talla_chaleco" in b) {
    const talla = String(b.talla_chaleco ?? "").trim().toUpperCase();
    if (talla && !TALLAS.some((t) => t === talla)) return { error: "Esa talla de chaleco no existe." };
    data.talla_chaleco = talla;
  }
  if ("talla_camisa" in b) {
    const talla = String(b.talla_camisa ?? "").trim().toUpperCase();
    if (talla && !TALLAS_CAMISA.some((t) => t === talla)) return { error: "Esa talla de camisa no existe." };
    data.talla_camisa = talla;
  }
  if ("valor_total" in b) {
    const n = enteroNoNegativo(b.valor_total);
    if (n === null) return { error: "El valor total debe ser un número en pesos, sin decimales." };
    if (n > MAX_VALOR_DOTACION) return { error: "Ese valor total es demasiado alto: revisa que no sobren ceros." };
    data.valor_total = n;
  }
  if (Object.keys(data).length === 0) return { error: "No llegó ningún cambio para guardar." };
  return { data };
}

export interface DatosDescuento {
  valor: number;
  cuenta_cobro: string;
  nota: string | null;
}

/** «cc 1903», «CC-1903» o «1903» quedan como «CC-1903». Otro texto se deja como está. */
export function normalizarCuentaCobro(texto: unknown): string {
  const limpio = String(texto ?? "").trim();
  const m = limpio.toUpperCase().replace(/\s+/g, "").match(/^(?:CC[-_]?)?(\d{1,9})$/);
  return m ? `CC-${Number(m[1])}` : limpio;
}

export function validarDescuento(body: unknown): { error: string } | { data: DatosDescuento } {
  const b = (body ?? {}) as Record<string, unknown>;
  const valor = enteroNoNegativo(b.valor);
  if (valor === null || valor < 1) return { error: "Escribe cuánto se descontó, en pesos." };
  if (valor > MAX_VALOR_DOTACION) return { error: "Ese descuento es demasiado alto: revisa que no sobren ceros." };
  const cuenta_cobro = normalizarCuentaCobro(b.cuenta_cobro);
  if (cuenta_cobro.length > MAX_CUENTA_COBRO) return { error: "La cuenta de cobro es demasiado larga." };
  const nota = typeof b.nota === "string" && b.nota.trim() ? b.nota.trim() : null;
  if (nota && nota.length > MAX_NOTA_DESCUENTO) return { error: `La nota admite hasta ${MAX_NOTA_DESCUENTO} caracteres.` };
  return { data: { valor, cuenta_cobro, nota } };
}

// ─── Cruce por nombre con los contactos ──────────────────────────────────────

/** Mayúsculas, sin tildes ni signos y con un solo espacio: «Peña  Ríos» → «PENA RIOS». */
export function normalizarNombre(texto: unknown): string {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface ContactoParaCruce {
  id: string;
  nombres: string;
  apellidos: string;
  nombreCompleto: string;
}

export function nombreDeContacto(c: Pick<ContactoParaCruce, "nombres" | "apellidos" | "nombreCompleto">): string {
  const armado = [c.nombres, c.apellidos].map((x) => String(x ?? "").trim()).filter(Boolean).join(" ");
  return armado || String(c.nombreCompleto ?? "").trim();
}

interface ContactoIndexado {
  id: string;
  /** Las formas en que aparece su nombre, ya normalizadas y partidas en palabras. */
  variantes: string[][];
}

export interface IndiceContactos {
  porNombre: Map<string, Set<string>>;
  contactos: ContactoIndexado[];
}

export function crearIndiceContactos(contactos: ContactoParaCruce[]): IndiceContactos {
  const porNombre = new Map<string, Set<string>>();
  const indexados: ContactoIndexado[] = [];
  for (const c of contactos) {
    const formas = new Set(
      [normalizarNombre(`${c.nombres ?? ""} ${c.apellidos ?? ""}`), normalizarNombre(c.nombreCompleto)].filter(Boolean)
    );
    if (formas.size === 0) continue;
    for (const forma of formas) {
      const ids = porNombre.get(forma) ?? new Set<string>();
      ids.add(c.id);
      porNombre.set(forma, ids);
    }
    indexados.push({ id: c.id, variantes: [...formas].map((f) => f.split(" ")) });
  }
  return { porNombre, contactos: indexados };
}

/** Si de una palabra a la otra hay una sola letra cambiada, de más o de menos. */
function aUnaLetra(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  const [corta, larga] = a.length <= b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < corta.length && corta[i] === larga[i]) i++;
  // Desde la primera diferencia, el resto tiene que coincidir: saltando una letra en las dos
  // (cambiada) o solo en la larga (de más).
  const restoCorta = corta.slice(corta.length === larga.length ? i + 1 : i);
  return restoCorta === larga.slice(i + 1);
}

/** Dos palabras se parecen si son iguales o difieren en una sola letra (solo en palabras de 4 o más). */
function parecidas(a: string, b: string): boolean {
  return a === b || (a.length >= 4 && b.length >= 4 && aUnaLetra(a, b));
}

export interface SugerenciaContacto {
  id: string;
  puntaje: number;
  motivo: string;
}

export interface ResultadoCruce {
  /** El único contacto cuyo nombre es idéntico. `null` si no hay, o si hay más de uno. */
  exacto: string | null;
  /** Los que podrían ser, del más probable al menos. Vacío cuando hay `exacto`. */
  sugerencias: SugerenciaContacto[];
}

const MAX_SUGERENCIAS = 4;

/**
 * Desde este puntaje el nombre es prácticamente el mismo: idéntico, con las
 * palabras en otro orden, o uno contenido en el otro.
 */
export const PARECIDO_FUERTE = 0.85;

/**
 * Busca a quién corresponde un nombre. Solo da por hecho el enlace cuando el
 * nombre completo es idéntico (sin contar tildes ni mayúsculas) al de un único
 * contacto. Todo lo demás son sugerencias para que una persona confirme.
 */
export function cruzarNombre(nombre: string, indice: IndiceContactos): ResultadoCruce {
  const normal = normalizarNombre(nombre);
  if (!normal) return { exacto: null, sugerencias: [] };

  const iguales = indice.porNombre.get(normal);
  if (iguales && iguales.size === 1) return { exacto: [...iguales][0], sugerencias: [] };

  const palabras = normal.split(" ");
  const ordenadas = [...palabras].sort().join(" ");
  const sugerencias: SugerenciaContacto[] = [];

  for (const c of indice.contactos) {
    let mejor: SugerenciaContacto | null = null;
    for (const variante of c.variantes) {
      const s = compararPalabras(palabras, ordenadas, variante);
      if (s && (!mejor || s.puntaje > mejor.puntaje)) mejor = { id: c.id, ...s };
    }
    if (mejor) sugerencias.push(mejor);
  }

  sugerencias.sort((a, b) => b.puntaje - a.puntaje || a.id.localeCompare(b.id));
  return { exacto: null, sugerencias: sugerencias.slice(0, MAX_SUGERENCIAS) };
}

function compararPalabras(
  palabras: string[],
  ordenadas: string,
  contacto: string[]
): { puntaje: number; motivo: string } | null {
  if (palabras.join(" ") === contacto.join(" ")) {
    return { puntaje: 1, motivo: "Mismo nombre (hay más de un contacto igual)" };
  }
  if ([...contacto].sort().join(" ") === ordenadas) {
    return { puntaje: 0.97, motivo: "Las mismas palabras en otro orden" };
  }

  const comunes = palabras.filter((p) => contacto.includes(p)).length;
  // Sin ninguna palabra idéntica no es la misma persona: se descarta de una vez (son miles de contactos).
  if (comunes === 0) return null;
  const largo = Math.max(palabras.length, contacto.length);

  if (palabras.length >= 2 && comunes === palabras.length) {
    return { puntaje: 0.9 + 0.01 * palabras.length, motivo: "El contacto tiene el nombre más completo" };
  }
  if (contacto.length >= 2 && contacto.every((c) => palabras.includes(c))) {
    return { puntaje: 0.85 + 0.01 * contacto.length, motivo: "Al contacto le falta parte del nombre" };
  }
  const similares = palabras.filter((p) => contacto.some((c) => parecidas(p, c))).length;
  if (similares === palabras.length && palabras.length === contacto.length) {
    return { puntaje: 0.8, motivo: "Se escribe casi igual" };
  }
  if (comunes >= 2 && comunes / largo >= 0.5) {
    return { puntaje: 0.4 + 0.1 * comunes, motivo: `Coincide en ${comunes} palabras` };
  }
  if (similares >= 2 && similares / largo >= 0.6) {
    return { puntaje: 0.35 + 0.1 * similares, motivo: `Se parece en ${similares} palabras` };
  }
  return null;
}
