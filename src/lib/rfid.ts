/** Forma única de un código RFID: sin espacios, dos puntos ni guiones, en MAYÚSCULAS (los lectores UHF lo escriben así). */
export const normalizarRfid = (codigo: string | null | undefined): string =>
  (codigo ?? "").replace(/[\s:-]/g, "").toUpperCase();
