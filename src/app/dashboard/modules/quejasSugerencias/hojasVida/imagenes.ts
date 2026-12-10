const TIPOS_OK = ["image/png", "image/jpeg", "image/webp"];

export async function logoDesdeArchivo(archivo: File, maxLado = 640): Promise<string> {
  if (!TIPOS_OK.includes(archivo.type)) throw new Error("Usa una imagen PNG, JPG o WebP.");
  if (archivo.size > 8 * 1024 * 1024) throw new Error("La imagen pesa más de 8 MB.");

  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("No se pudo leer la imagen."));
      i.src = url;
    });
    const escala = Math.min(1, maxLado / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL("image/png");
    return png.length <= 380_000 ? png : canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}
