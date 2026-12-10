"use client";

export const LADO_MAXIMO = 1600;
const CALIDAD_JPEG = 0.8;

export function dimensionesAjustadas(ancho: number, alto: number, ladoMaximo = LADO_MAXIMO) {
  if (!ancho || !alto) return { ancho: 0, alto: 0 };
  const escala = Math.min(1, ladoMaximo / Math.max(ancho, alto));
  return { ancho: Math.max(1, Math.round(ancho * escala)), alto: Math.max(1, Math.round(alto * escala)) };
}

async function cargar(archivo: Blob) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(archivo, { imageOrientation: "from-image" });
      return { fuente: bitmap as CanvasImageSource, ancho: bitmap.width, alto: bitmap.height, cerrar: () => bitmap.close() };
    } catch {}
  }
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("No se pudo leer la imagen"));
      i.src = url;
    });
    return { fuente: img as CanvasImageSource, ancho: img.naturalWidth, alto: img.naturalHeight, cerrar: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

export async function prepararFoto(archivo: Blob): Promise<Blob> {
  const imagen = await cargar(archivo);
  try {
    const { ancho, alto } = dimensionesAjustadas(imagen.ancho, imagen.alto);
    if (!ancho || !alto) throw new Error("No se pudo leer la imagen");
    const canvas = document.createElement("canvas");
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No se pudo procesar la imagen");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(imagen.fuente, 0, 0, ancho, alto);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", CALIDAD_JPEG));
    if (!blob) throw new Error("No se pudo procesar la imagen");
    return blob;
  } finally {
    imagen.cerrar();
  }
}
