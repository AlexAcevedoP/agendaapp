/** Forma única de un código RFID: sin espacios, dos puntos ni guiones, en MAYÚSCULAS (los lectores UHF lo escriben así). */
export const normalizarRfid = (codigo: string | null | undefined): string =>
  (codigo ?? "").replace(/[\s:-]/g, "").toUpperCase();

/** Tag UHF nuevo (EPC de 96 bits): 24 hexadecimales. Otros códigos son de antes de etiquetar con UHF. */
export const esTagUhf = (codigo: string | null | undefined): boolean => /^[0-9A-F]{24}$/.test(normalizarRfid(codigo));
