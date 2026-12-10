import {
  TIPOS_ACTIVO,
  type TipoActivo,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';

export interface EquipoRequerido {
  tipoActivo: TipoActivo;
  cantidad: number;
}

type Paquete = Partial<Record<TipoActivo, number>>;

export interface ServicioConEquipo {
  codigo?: string;
  productos: string[];
  alegra: string[];
  nombre: string;
  alias?: string[];
  equipos: Paquete;
  dosConvocatorias?: boolean;
}

const PAQUETE_COMPLETO: Paquete = {
  canasta_sonido: 1,
  pantalla_tripode: 1,
  bafle_tripode: 1,
  videobeam: 1,
  tula_cables: 1,
};

export const SERVICIOS_CON_EQUIPO: ServicioConEquipo[] = [
  {
    codigo: '557',
    productos: ['c5427605-cb27-4920-a4cc-11da1435ad72'],
    alegra: ['22'],
    nombre: 'Sonido, proyección y grabación de audio',
    alias: ['Servicio de Sonido Completo', 'Sonido Completo', 'Sonido Completo hasta 100 personas'],
    equipos: PAQUETE_COMPLETO,
  },
  {
    codigo: '1167',
    productos: ['f7f17cbc-ecc9-4ed5-9685-d2a5bf1d5565'],
    alegra: ['464'],
    nombre: 'Sonido Completo por 3 horas',
    alias: ['Sonido Completo x 3 horas'],
    equipos: PAQUETE_COMPLETO,
  },
  {
    codigo: '1027',
    productos: ['5f7d2b8e-b759-4bc0-b620-2e4956e9461d'],
    alegra: ['458'],
    nombre: 'Sonido completo para 1ª convocatoria + Sonido Completo para 2ª Convocatoria con descuento',
    alias: ['Servicio de sonido completo para 2 convocatorias'],
    equipos: PAQUETE_COMPLETO,
    dosConvocatorias: true,
  },
  {
    productos: ['a60c452d-2cab-4ea8-99ea-551d00822ccf'],
    alegra: ['457'],
    nombre: 'Sonido básico para 1ª convocatoria + Sonido Completo para 2ª Convocatoria',
    equipos: PAQUETE_COMPLETO,
    dosConvocatorias: true,
  },
  {
    codigo: '587',
    productos: ['6abdac62-0788-4cd9-abb7-88a88e9c4a2d'],
    alegra: ['258'],
    nombre: 'Alquiler de Pantalla',
    alias: ['Alquiler de Pantalla sin operario'],
    equipos: PAQUETE_COMPLETO,
  },
  {
    codigo: '583',
    productos: ['9b375d4d-3956-49e1-8315-5f8d2af86d5f'],
    alegra: ['127'],
    nombre: 'Alquiler de Video Beam',
    alias: ['Alquiler de Video Beam sin operario'],
    equipos: PAQUETE_COMPLETO,
  },
  {
    codigo: '591',
    productos: ['f3f965b4-9ec1-493e-9e2b-1db74295751b'],
    alegra: ['81'],
    nombre: 'Conexión doble Video Beam',
    alias: ['Conexión pantalla doble', 'Conexión de Asambleas'],
    equipos: { proyeccion_doble: 1 },
  },
  {
    codigo: '573',
    productos: ['375f7553-587c-4814-a0f3-e77f4a650086'],
    alegra: ['43'],
    nombre: 'Alquiler de Bafle con Micrófono',
    alias: ['Bafle con Micrófono', 'Bafle adicional'],
    equipos: { bafle_tripode: 1 },
  },
  {
    codigo: '579',
    productos: ['e44d3f22-7908-43d4-a8f7-3ec7f03c2369'],
    alegra: ['74'],
    nombre: 'Alquiler Video Beam con pantalla sin operario',
    alias: ['VideoBeam con pantalla', 'Alquiler de Videobeam y Pantalla'],
    equipos: { pantalla_tripode: 1, videobeam: 1 },
  },
  {
    codigo: '827',
    productos: ['97041077-208c-442c-a61c-71335e5835ef'],
    alegra: ['433'],
    nombre: 'Servicio de grabación de audio',
    equipos: { solo_grabacion: 1 },
  },
];

const PREFIJOS_COMERCIALES = new Set(['ph', 'cia', 'esp', 'r']);

const PALABRAS_IGNORADAS = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas',
  'y', 'e', 'o', 'u', 'con', 'para', 'por', 'al', 'a', 'en',
]);

function normalizar(texto?: string | null): string {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function codigoDeNombre(nombre?: string | null): string | null {
  const match = String(nombre || '').match(/^\s*(\d{3,4})\s*-/);
  return match ? match[1] : null;
}

export function huellaServicio(texto?: string | null): string {
  const base = normalizar(texto);
  if (!base) return '';

  const palabras = base.split(' ');
  while (palabras.length > 1 && (PREFIJOS_COMERCIALES.has(palabras[0]) || /^\d{3,4}$/.test(palabras[0]))) {
    palabras.shift();
  }

  return palabras.filter((p) => !PALABRAS_IGNORADAS.has(p)).join('');
}

const POR_PRODUCTO = new Map<string, ServicioConEquipo>();
const POR_ALEGRA = new Map<string, ServicioConEquipo>();
const POR_CODIGO = new Map<string, ServicioConEquipo>();
const POR_HUELLA = new Map<string, ServicioConEquipo>();
for (const servicio of SERVICIOS_CON_EQUIPO) {
  for (const id of servicio.productos) POR_PRODUCTO.set(id, servicio);
  for (const id of servicio.alegra) POR_ALEGRA.set(String(id), servicio);
  if (servicio.codigo) POR_CODIGO.set(servicio.codigo, servicio);
  POR_HUELLA.set(huellaServicio(servicio.nombre), servicio);
  for (const alias of servicio.alias || []) POR_HUELLA.set(huellaServicio(alias), servicio);
}

export interface ItemCotizacion {
  id?: string | number | null;
  c_nombre_dp?: string | null;
  c_id_alegra?: string | number | null;
  c_name?: string | null;
  c_descripcion?: string | null;
  c_cantidad?: string | number | null;
}

export function servicioDeItem(item: ItemCotizacion): ServicioConEquipo | null {
  const producto = String(item.c_nombre_dp ?? '').trim();
  if (producto && POR_PRODUCTO.has(producto)) return POR_PRODUCTO.get(producto)!;

  const alegra = String(item.c_id_alegra ?? '').trim();
  if (alegra && POR_ALEGRA.has(alegra)) return POR_ALEGRA.get(alegra)!;

  const codigo = codigoDeNombre(item.c_name) || codigoDeNombre(item.c_descripcion);
  if (codigo && POR_CODIGO.has(codigo)) return POR_CODIGO.get(codigo)!;

  for (const texto of [item.c_name, item.c_descripcion]) {
    const huella = huellaServicio(texto);
    if (huella && POR_HUELLA.has(huella)) return POR_HUELLA.get(huella)!;
  }
  return null;
}

export function cantidadDeItem(item: ItemCotizacion): number {
  const crudo = String(item.c_cantidad ?? '').trim();
  if (!crudo) return 1;
  const n = parseInt(crudo, 10);
  if (!Number.isFinite(n)) return 1;
  return Math.max(n, 0);
}

export interface LineaEquipoItem {
  itemId: string | null;
  servicio: string;
  nombreItem: string;
  cantidad: number;
  equipos: EquipoRequerido[];
  dosConvocatorias: boolean;
}

export interface EquiposDeItems {
  equipos: EquipoRequerido[];
  lineas: LineaEquipoItem[];
}

export function calcularEquiposDeItems(items: ItemCotizacion[]): EquiposDeItems {
  const total = new Map<TipoActivo, number>();
  const lineas: LineaEquipoItem[] = [];

  for (const item of items || []) {
    const servicio = servicioDeItem(item);
    if (!servicio) continue;

    const cantidad = cantidadDeItem(item);
    if (cantidad <= 0) continue;

    const equipos: EquipoRequerido[] = [];
    for (const [tipo, porUnidad] of Object.entries(servicio.equipos)) {
      const tipoActivo = tipo as TipoActivo;
      const suma = (porUnidad || 0) * cantidad;
      if (suma <= 0) continue;
      equipos.push({ tipoActivo, cantidad: suma });
      total.set(tipoActivo, (total.get(tipoActivo) || 0) + suma);
    }
    if (equipos.length === 0) continue;

    lineas.push({
      itemId: item.id != null ? String(item.id) : null,
      servicio: servicio.nombre,
      nombreItem: String(item.c_name || servicio.nombre),
      cantidad,
      equipos,
      dosConvocatorias: Boolean(servicio.dosConvocatorias),
    });
  }

  const equipos = TIPOS_ACTIVO.filter((t) => (total.get(t) || 0) > 0).map((t) => ({
    tipoActivo: t,
    cantidad: total.get(t) as number,
  }));

  return { equipos, lineas };
}
