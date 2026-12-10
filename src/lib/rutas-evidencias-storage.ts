import { randomUUID } from "node:crypto";
import { getSistevotBucket } from "@/../lib/firebase-admin";
import type { EvidenciaInput } from "@/lib/rutas-fases";
import type { Fase } from "@/lib/rutas";

export const MAX_BYTES_ARCHIVO = 8 * 1024 * 1024;

const FORMATOS: Array<{ mime: string; ext: string; firma: (b: Buffer) => boolean }> = [
  { mime: "image/jpeg", ext: "jpg", firma: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/png",
    ext: "png",
    firma: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mime: "image/webp",
    ext: "webp",
    firma: (b) => b.length > 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
  },
];

export interface ArchivoEvidencia {
  tipo: "foto" | "firma";
  buffer: Buffer;
}

export function validarArchivos(archivos: ArchivoEvidencia[]): string | null {
  for (const a of archivos) {
    if (a.buffer.length === 0) return "Uno de los archivos llegó vacío";
    if (a.buffer.length > MAX_BYTES_ARCHIVO) return "Una de las fotos es demasiado pesada";
    if (!FORMATOS.some((f) => f.firma(a.buffer))) return "Las fotos y la firma deben ser imágenes JPG, PNG o WEBP";
  }
  return null;
}

export async function subirEvidencias(
  base: { rutaId: number; cot: string; fase: Fase },
  archivos: ArchivoEvidencia[]
): Promise<EvidenciaInput[]> {
  if (archivos.length === 0) return [];
  const bucket = getSistevotBucket();
  const cot = base.cot.replace(/[^A-Za-z0-9_-]/g, "");
  const subidas: EvidenciaInput[] = [];
  try {
    for (const a of archivos) {
      const formato = FORMATOS.find((f) => f.firma(a.buffer))!;
      const token = randomUUID();
      const path = `Rutas/${base.rutaId}/${cot}/${base.fase}/${Date.now()}-${a.tipo}-${randomUUID()}.${formato.ext}`;
      await bucket.file(path).save(a.buffer, {
        resumable: false,
        contentType: formato.mime,
        metadata: {
          cacheControl: "private, max-age=31536000",
          metadata: {
            firebaseStorageDownloadTokens: token,
            ruta: String(base.rutaId),
            cot: base.cot,
            fase: base.fase,
            tipo: a.tipo,
            origen: "logistica",
          },
        },
      });
      subidas.push({
        tipo: a.tipo,
        path,
        url: `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`,
        contentType: formato.mime,
        bytes: a.buffer.length,
      });
    }
  } catch (error) {
    await borrarEvidencias(subidas.map((s) => s.path));
    throw error;
  }
  return subidas;
}

export async function borrarEvidencias(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    const bucket = getSistevotBucket();
    await Promise.all(paths.map((p) => bucket.file(p).delete({ ignoreNotFound: true }).catch(() => undefined)));
  } catch (error) {
    console.error("borrarEvidencias:", error);
  }
}
