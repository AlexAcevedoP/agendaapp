import { createHash, randomUUID } from 'node:crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { getSistevotBucket } from '@/../lib/firebase-admin';
import { normalizarRfid } from '@/lib/rfid';
import { COL_UNIDADES, ErrorInventario } from '@/lib/inventario-grupos';
import {
  CATEGORIAS_NOVEDAD,
  MAX_BYTES_FOTO_NOVEDAD,
  MAX_BYTES_FOTOS_TOTAL,
  MAX_DESCRIPCION_NOVEDAD,
  MAX_FOTOS_NOVEDAD,
  MIN_DESCRIPCION_NOVEDAD,
  type CategoriaNovedad,
  type EstadoNovedad,
  type FotoNovedad,
  type NovedadEquipo,
  type OrigenNovedad,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/novedades';
import type { TipoActivo, UnidadEstado } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';

export const COL_NOVEDADES = 'inventario_novedades';
const COL_LIMITES = 'inventario_novedades_limites';

const MAX_REPORTES_POR_HORA = 10;
const HORA_MS = 60 * 60 * 1000;

function aIso(v: unknown): string | null {
  const fecha = (v as { toDate?: () => Date } | null)?.toDate?.();
  return fecha ? fecha.toISOString() : null;
}
const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);

export function docANovedad(d: FirebaseFirestore.DocumentSnapshot): NovedadEquipo {
  const x = d.data() ?? {};
  const origen: OrigenNovedad = x.origen === 'publico' || x.origen === 'panel' ? x.origen : 'joget';
  return {
    id: d.id,
    unidadId: String(x.unidadId ?? ''),
    origen,
    radicado: texto(x.radicado),
    tipoActivo: texto(x.tipoActivo),
    rfid: texto(x.rfid),
    referencia: texto(x.referencia),
    grupo: texto(x.grupo),
    operario: texto(x.operario),
    contacto: texto(x.contacto),
    categoria: CATEGORIAS_NOVEDAD.some((c) => c.id === x.categoria) ? x.categoria : null,
    fechaReporte: texto(x.fechaReporte),
    descripcion: texto(x.descripcion),
    fotos: Array.isArray(x.fotos)
      ? x.fotos.filter((f: FotoNovedad) => f && typeof f.url === 'string')
      : [],
    evidencias: Array.isArray(x.evidencias) ? x.evidencias.filter((e: unknown) => typeof e === 'string') : [],
    estado: x.estado === 'resuelto' || x.estado === 'por_resolver' ? x.estado : null,
    tecnico: texto(x.tecnico),
    fechaSolucion: texto(x.fechaSolucion),
    observaciones: texto(x.observaciones),
    creadoEn: aIso(x.creadoEn) ?? aIso(x.jogetCreado),
    gestionadaEn: aIso(x.gestionadaEn),
    gestionadaPor: texto(x.gestionadaPor),
    migradoEn: aIso(x.migradoEn),
  };
}

const masRecientePrimero = (a: NovedadEquipo, b: NovedadEquipo) => (b.creadoEn ?? '').localeCompare(a.creadoEn ?? '');

export async function listarNovedades(estado?: EstadoNovedad): Promise<NovedadEquipo[]> {
  const col = appagendaDb.collection(COL_NOVEDADES);
  const snap = await (estado ? col.where('estado', '==', estado) : col).get();
  return snap.docs.map(docANovedad).sort(masRecientePrimero);
}

export async function novedadesDeUnidad(unidadId: string): Promise<NovedadEquipo[]> {
  const snap = await appagendaDb.collection(COL_NOVEDADES).where('unidadId', '==', unidadId).get();
  return snap.docs.map(docANovedad).sort(masRecientePrimero);
}

function campoTexto(v: unknown, nombre: string, max: number): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') throw new ErrorInventario(`El campo "${nombre}" no es válido.`);
  const t = v.trim();
  if (t.length > max) throw new ErrorInventario(`El campo "${nombre}" no puede pasar de ${max} caracteres.`);
  return t || null;
}

export async function actualizarNovedad(id: string, crudo: unknown, email: string): Promise<NovedadEquipo> {
  const x = (crudo ?? {}) as Record<string, unknown>;
  if (x.estado !== 'resuelto' && x.estado !== 'por_resolver') throw new ErrorInventario('El estado no es válido.');
  const cambio = {
    estado: x.estado as EstadoNovedad,
    tecnico: campoTexto(x.tecnico, 'Técnico', 120),
    fechaSolucion: campoTexto(x.fechaSolucion, 'Fecha de solución', 40),
    observaciones: campoTexto(x.observaciones, 'Observaciones', 2000),
  };
  const ref = appagendaDb.collection(COL_NOVEDADES).doc(id);
  await appagendaDb.runTransaction(async (tx) => {
    const actual = await tx.get(ref);
    if (!actual.exists) throw new ErrorInventario('La novedad ya no existe.', 404);
    tx.update(ref, { ...cambio, gestionadaEn: Timestamp.now(), gestionadaPor: email });
  });
  return docANovedad(await ref.get());
}

export interface EquipoPublico {
  id: string;
  nombre: string;
  tipoActivo: TipoActivo;
  grupo: string | null;
  rfid: string | null;
  estado: UnidadEstado;
}

export async function equipoPublico(params: { equipo?: string | null; rfid?: string | null }): Promise<EquipoPublico | null> {
  const id = params.equipo?.trim();
  const rfid = params.rfid?.trim();
  let doc: FirebaseFirestore.DocumentSnapshot | null = null;
  if (id && id.length <= 200 && !id.includes('/')) {
    const d = await appagendaDb.collection(COL_UNIDADES).doc(id).get();
    if (d.exists) doc = d;
  } else if (rfid && rfid.length <= 64) {
    const variantes = Array.from(new Set([rfid, rfid.toLowerCase(), normalizarRfid(rfid)]));
    const snap = await appagendaDb.collection(COL_UNIDADES).where('rfid', 'in', variantes).limit(1).get();
    doc = snap.docs[0] ?? null;
  }
  if (!doc) return null;
  const x = doc.data() ?? {};
  return {
    id: doc.id,
    nombre: String(x.nombre ?? ''),
    tipoActivo: x.tipoActivo,
    grupo: texto(x.grupo),
    rfid: texto(x.rfid),
    estado: x.estado ?? 'activo',
  };
}

const FORMATOS: Array<{ mime: string; ext: string; firma: (b: Buffer) => boolean }> = [
  { mime: 'image/jpeg', ext: 'jpg', firma: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/png',
    ext: 'png',
    firma: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mime: 'image/webp',
    ext: 'webp',
    firma: (b) => b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
];

export function validarFotos(fotos: Buffer[]): void {
  if (fotos.length > MAX_FOTOS_NOVEDAD) throw new ErrorInventario(`Puedes adjuntar hasta ${MAX_FOTOS_NOVEDAD} fotos.`);
  let total = 0;
  for (const f of fotos) {
    if (f.length === 0) throw new ErrorInventario('Una de las fotos llegó vacía.');
    if (f.length > MAX_BYTES_FOTO_NOVEDAD) throw new ErrorInventario('Una de las fotos es demasiado pesada.');
    if (!FORMATOS.some((x) => x.firma(f))) throw new ErrorInventario('Las fotos deben ser imágenes JPG, PNG o WEBP.');
    total += f.length;
  }
  if (total > MAX_BYTES_FOTOS_TOTAL) throw new ErrorInventario('Las fotos pesan demasiado juntas. Quita alguna e inténtalo de nuevo.');
}

export async function verificarLimite(ip: string): Promise<void> {
  const clave = createHash('sha256').update(`novedades:${ip}`).digest('hex').slice(0, 40);
  const ref = appagendaDb.collection(COL_LIMITES).doc(clave);
  await appagendaDb.runTransaction(async (tx) => {
    const d = await tx.get(ref);
    const ahora = Date.now();
    const inicio = (d.get('ventanaInicio') as Timestamp | undefined)?.toMillis() ?? 0;
    if (!d.exists || ahora - inicio > HORA_MS) {
      tx.set(ref, { ventanaInicio: Timestamp.fromMillis(ahora), conteo: 1 });
      return;
    }
    if ((d.get('conteo') ?? 0) >= MAX_REPORTES_POR_HORA) {
      throw new ErrorInventario('Se enviaron demasiados reportes desde esta conexión. Espera un rato e inténtalo de nuevo.', 429);
    }
    tx.update(ref, { conteo: FieldValue.increment(1) });
  });
}

function partesColombia(d: Date) {
  const co = new Date(d.getTime() - 5 * HORA_MS);
  const p = (n: number) => String(n).padStart(2, '0');
  return { y: co.getUTCFullYear(), m: p(co.getUTCMonth() + 1), d: p(co.getUTCDate()), h: p(co.getUTCHours()), mi: p(co.getUTCMinutes()) };
}

export interface EntradaReportePublico {
  unidadId: string;
  nombre: string;
  contacto: string | null;
  categoria: CategoriaNovedad | null;
  descripcion: string;
}

export function leerReportePublico(form: FormData): EntradaReportePublico {
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === 'string' ? v : null;
  };
  const unidadId = (get('unidadId') ?? '').trim();
  if (!unidadId) throw new ErrorInventario('Falta el equipo. Vuelve a escanear el código QR.');
  const nombre = campoTexto(get('nombre'), 'Tu nombre', 120);
  if (!nombre) throw new ErrorInventario('Escribe tu nombre.');
  const descripcion = campoTexto(get('descripcion'), 'Descripción', MAX_DESCRIPCION_NOVEDAD);
  if (!descripcion || descripcion.length < MIN_DESCRIPCION_NOVEDAD) {
    throw new ErrorInventario('Cuéntanos qué pasó con el equipo.');
  }
  const categoria = get('categoria');
  return {
    unidadId,
    nombre,
    contacto: campoTexto(get('contacto'), 'Teléfono o correo', 120),
    categoria: CATEGORIAS_NOVEDAD.some((c) => c.id === categoria) ? (categoria as CategoriaNovedad) : null,
    descripcion,
  };
}

export async function crearNovedadPublica(entrada: EntradaReportePublico, fotos: Buffer[]): Promise<{ radicado: string }> {
  const unidad = await appagendaDb.collection(COL_UNIDADES).doc(entrada.unidadId).get();
  if (!unidad.exists) throw new ErrorInventario('No encontramos el equipo. Vuelve a escanear el código QR.', 404);

  const ref = appagendaDb.collection(COL_NOVEDADES).doc();
  const ahora = new Date();
  const t = partesColombia(ahora);
  const radicado = `NOV-${t.y}${t.m}${t.d}-${ref.id.slice(0, 5).toUpperCase()}`;

  const subidas: FotoNovedad[] = [];
  const bucket = fotos.length ? getSistevotBucket() : null;
  try {
    for (const buffer of fotos) {
      const formato = FORMATOS.find((f) => f.firma(buffer))!;
      const token = randomUUID();
      const path = `Inventario/novedades/${ref.id}/${Date.now()}-${randomUUID()}.${formato.ext}`;
      await bucket!.file(path).save(buffer, {
        resumable: false,
        contentType: formato.mime,
        metadata: {
          cacheControl: 'private, max-age=31536000',
          metadata: { firebaseStorageDownloadTokens: token, novedad: ref.id, unidad: unidad.id, origen: 'reporte-publico' },
        },
      });
      subidas.push({
        url: `https://firebasestorage.googleapis.com/v0/b/${bucket!.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`,
        path,
        contentType: formato.mime,
        bytes: buffer.length,
      });
    }

    await ref.set({
      unidadId: unidad.id,
      origen: 'publico',
      radicado,
      tipoActivo: unidad.get('tipoActivo') ?? null,
      rfid: unidad.get('rfid') ?? null,
      referencia: unidad.get('nombre') ?? null,
      grupo: unidad.get('grupo') ?? null,
      operario: entrada.nombre,
      contacto: entrada.contacto,
      categoria: entrada.categoria,
      fechaReporte: `${t.d}-${t.m}-${t.y} ${t.h}:${t.mi}`,
      descripcion: entrada.descripcion,
      fotos: subidas,
      evidencias: [],
      estado: 'por_resolver',
      tecnico: null,
      fechaSolucion: null,
      observaciones: null,
      creadoEn: Timestamp.fromDate(ahora),
    });
  } catch (error) {
    if (bucket) await Promise.all(subidas.map((s) => bucket.file(s.path).delete({ ignoreNotFound: true }).catch(() => undefined)));
    throw error;
  }
  return { radicado };
}
