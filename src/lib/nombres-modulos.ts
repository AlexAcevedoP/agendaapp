export const MAX_NOMBRE_MODULO = 40;

export function limpiarNombreModulo(nombre: string): string {
  return nombre.replace(/\s+/g, " ").trim();
}

export function claveNombreModulo(nombre: string): string {
  return limpiarNombreModulo(nombre)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export function clavesRepetidas(nombres: string[]): Set<string> {
  const vistas = new Set<string>();
  const repetidas = new Set<string>();
  for (const nombre of nombres) {
    const clave = claveNombreModulo(nombre);
    if (vistas.has(clave)) repetidas.add(clave);
    else vistas.add(clave);
  }
  return repetidas;
}
