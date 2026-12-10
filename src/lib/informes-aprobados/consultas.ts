import { getDbPool } from "@/lib/db";
import { diaColombia } from "@/lib/hora-colombia";
import { normalizarCot } from "@/lib/rutas";
import { enviosDeInformes, type EnvioInforme } from "./enviados";
import {
  claveAprobador,
  ENVIO_ENVIADOS,
  ENVIO_PENDIENTES,
  type AprobadorInformes,
  type ArchivoInforme,
  type DetalleInformeAprobado,
  type FiltrosInformesAprobados,
  type InformeAprobado,
  type PaginaInformesAprobados,
} from "./tipos";

type Fila = Record<string, unknown>;

interface Confirmacion {
  cotizacion: string;
  nombre: string;
  email: string | null;
  en: Date | null;
}

interface DatosCotizacion {
  cliente: string | null;
  nit: string | null;
  tipoServicio: string | null;
  fechaServicio: string | null;
}

const TABLA_INEXISTENTE = 1146;
const LOTE = 1000;

function texto(v: unknown): string | null {
  const s = v == null ? "" : String(v).trim();
  return s || null;
}

function sinTildes(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function soloDigitos(s: string | null): string {
  return (s ?? "").replace(/\D/g, "");
}

function faltaLaTabla(error: unknown): boolean {
  return (error as { errno?: number })?.errno === TABLA_INEXISTENTE;
}

function diaDelServicio(crudo: unknown): string | null {
  const m = String(crudo ?? "").trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  return `${m[3]}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function nombreDeUrl(url: string): string {
  try {
    return decodeURIComponent(new URL(url).pathname).split("/").pop() || "Archivo";
  } catch {
    return "Archivo";
  }
}

function archivosDeReporte(crudo: unknown): ArchivoInforme[] {
  let lista: unknown = crudo;
  if (typeof crudo === "string") {
    try {
      lista = JSON.parse(crudo);
    } catch {
      try {
        lista = JSON.parse(crudo.replace(/[\u0000\u2028\u2029]/g, "").replace(/\r/g, "\n").trim());
      } catch {
        return [];
      }
    }
  }
  if (!Array.isArray(lista)) return [];
  return lista
    .map((r) => ({ nombre: String(r?.name ?? "").trim(), url: String(r?.url ?? "").trim() }))
    .filter((a) => /^https?:\/\//i.test(a.url))
    .map((a) => ({ nombre: a.nombre || nombreDeUrl(a.url), url: a.url }));
}

async function confirmaciones(cotizacion?: string): Promise<Confirmacion[]> {
  let filas: Fila[];
  try {
    const [resultado] = await getDbPool().query(
      `SELECT event_key, confirmado_por_nombre, confirmado_por_email, confirmado_en
         FROM candelario_informes_confirmacion
        WHERE confirmado = 1${cotizacion ? " AND event_key = ?" : ""}`,
      cotizacion ? [cotizacion] : []
    );
    filas = resultado as Fila[];
  } catch (error) {
    if (faltaLaTabla(error)) return [];
    throw error;
  }

  const lista: Confirmacion[] = [];
  for (const f of filas) {
    const cot = normalizarCot(f.event_key);
    if (!cot) continue;
    const email = texto(f.confirmado_por_email);
    const en = f.confirmado_en ? new Date(f.confirmado_en as Date | string) : null;
    lista.push({
      cotizacion: cot,
      nombre: texto(f.confirmado_por_nombre) ?? email ?? "Sin nombre",
      email,
      en: en && !Number.isNaN(en.getTime()) ? en : null,
    });
  }
  return lista;
}

async function datosDeCotizaciones(cotizaciones: string[]): Promise<Map<string, DatosCotizacion>> {
  const datos = new Map<string, DatosCotizacion>();
  const ids = Array.from(new Set(cotizaciones.flatMap((c) => [c, c.replace(/^COT-/, "")])));
  for (let i = 0; i < ids.length; i += LOTE) {
    const [filas] = await getDbPool().query(
      `SELECT s.id, s.c_eleccion_servicio, s.c_fecha_primera_convocatoria,
              c.c_nombre_ph_empresa, c.c_NIT_cliente
         FROM app_fd_sol_cot_service s
         LEFT JOIN app_fd_sol_cot_client c ON c.id = s.id
        WHERE s.id IN (?)`,
      [ids.slice(i, i + LOTE)]
    );
    for (const f of filas as Fila[]) {
      const cot = normalizarCot(f.id);
      if (!cot || datos.has(cot)) continue;
      datos.set(cot, {
        cliente: texto(f.c_nombre_ph_empresa),
        nit: texto(f.c_NIT_cliente),
        tipoServicio: texto(f.c_eleccion_servicio)?.toLowerCase() ?? null,
        fechaServicio: diaDelServicio(f.c_fecha_primera_convocatoria),
      });
    }
  }
  return datos;
}

async function archivosDeCotizaciones(cotizaciones: string[]): Promise<Map<string, ArchivoInforme[]>> {
  const archivos = new Map<string, ArchivoInforme[]>();
  if (cotizaciones.length === 0) return archivos;
  try {
    const [filas] = await getDbPool().query(`SELECT id, c_reports FROM app_fd_reports WHERE id IN (?)`, [
      cotizaciones,
    ]);
    for (const f of filas as Fila[]) {
      const cot = normalizarCot(f.id);
      if (cot) archivos.set(cot, archivosDeReporte(f.c_reports));
    }
  } catch (error) {
    if (!faltaLaTabla(error)) throw error;
  }
  return archivos;
}

function informeDe(
  c: Confirmacion,
  d: DatosCotizacion | undefined,
  archivos: number,
  envio: EnvioInforme | undefined
): InformeAprobado {
  return {
    cotizacion: c.cotizacion,
    cliente: d?.cliente ?? null,
    nit: d?.nit ?? null,
    tipoServicio: d?.tipoServicio ?? null,
    fechaServicio: d?.fechaServicio ?? null,
    aprobadoPor: c.nombre,
    aprobadoPorClave: claveAprobador(c.email, c.nombre),
    aprobadoEn: c.en ? c.en.toISOString() : null,
    archivos,
    enviadoPor: envio?.enviadoPor ?? null,
    enviadoEn: envio?.enviadoEn ?? null,
  };
}

function masRecientePrimero(a: InformeAprobado, b: InformeAprobado): number {
  const fa = a.aprobadoEn ? Date.parse(a.aprobadoEn) : 0;
  const fb = b.aprobadoEn ? Date.parse(b.aprobadoEn) : 0;
  return fb - fa || b.cotizacion.localeCompare(a.cotizacion, "es", { numeric: true });
}

function coincideCon(filtros: FiltrosInformesAprobados) {
  const q = sinTildes(filtros.q.trim());
  const qDigitos = soloDigitos(q);
  return (informe: InformeAprobado) => {
    if (filtros.tipo && informe.tipoServicio !== filtros.tipo) return false;
    if (filtros.aprobadoPor && informe.aprobadoPorClave !== filtros.aprobadoPor) return false;
    if (filtros.envio === ENVIO_ENVIADOS && !informe.enviadoPor) return false;
    if (filtros.envio === ENVIO_PENDIENTES && informe.enviadoPor) return false;
    if (filtros.desde || filtros.hasta) {
      const dia = informe.aprobadoEn ? diaColombia(new Date(informe.aprobadoEn)) : null;
      if (!dia) return false;
      if (filtros.desde && dia < filtros.desde) return false;
      if (filtros.hasta && dia > filtros.hasta) return false;
    }
    if (!q) return true;
    const enTexto = sinTildes(
      [informe.cotizacion, informe.cliente, informe.nit, informe.aprobadoPor].filter(Boolean).join(" ")
    );
    if (enTexto.includes(q)) return true;
    return (
      qDigitos.length >= 3 &&
      (soloDigitos(informe.cotizacion).includes(qDigitos) || soloDigitos(informe.nit).includes(qDigitos))
    );
  };
}

export async function paginaDeInformesAprobados(
  filtros: FiltrosInformesAprobados,
  paginaPedida: number,
  tamano: number
): Promise<PaginaInformesAprobados> {
  const lista = await confirmaciones();
  const [datos, envios] = await Promise.all([datosDeCotizaciones(lista.map((c) => c.cotizacion)), enviosDeInformes()]);
  const todos = lista
    .map((c) => informeDe(c, datos.get(c.cotizacion), 0, envios.get(c.cotizacion)))
    .sort(masRecientePrimero);

  const aprobadores = new Map<string, AprobadorInformes>();
  const tipos = new Set<string>();
  for (const informe of todos) {
    const aprobador = aprobadores.get(informe.aprobadoPorClave);
    if (aprobador) aprobador.cantidad++;
    else aprobadores.set(informe.aprobadoPorClave, { clave: informe.aprobadoPorClave, nombre: informe.aprobadoPor, cantidad: 1 });
    if (informe.tipoServicio) tipos.add(informe.tipoServicio);
  }

  const filtrados = todos.filter(coincideCon(filtros));
  const paginas = Math.max(1, Math.ceil(filtrados.length / tamano));
  const pagina = Math.min(Math.max(1, Math.trunc(paginaPedida) || 1), paginas);
  const visibles = filtrados.slice((pagina - 1) * tamano, pagina * tamano);
  const archivos = await archivosDeCotizaciones(visibles.map((i) => i.cotizacion));

  return {
    informes: visibles.map((i) => ({ ...i, archivos: archivos.get(i.cotizacion)?.length ?? 0 })),
    total: filtrados.length,
    totalGeneral: todos.length,
    enviados: todos.filter((i) => i.enviadoPor).length,
    pagina,
    tamano,
    aprobadores: Array.from(aprobadores.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    tipos: Array.from(tipos).sort((a, b) => a.localeCompare(b, "es")),
  };
}

export async function detalleDeInformeAprobado(cotizacion: string): Promise<DetalleInformeAprobado | null> {
  const [confirmacion] = await confirmaciones(cotizacion);
  if (!confirmacion) return null;
  const datos = await datosDeCotizaciones([confirmacion.cotizacion]);
  const archivos = (await archivosDeCotizaciones([confirmacion.cotizacion])).get(confirmacion.cotizacion) ?? [];
  const envio = (await enviosDeInformes(confirmacion.cotizacion)).get(confirmacion.cotizacion);
  return { informe: informeDe(confirmacion, datos.get(confirmacion.cotizacion), archivos.length, envio), archivos };
}

export async function estaAprobado(cotizacion: string): Promise<boolean> {
  return (await confirmaciones(cotizacion)).length > 0;
}
