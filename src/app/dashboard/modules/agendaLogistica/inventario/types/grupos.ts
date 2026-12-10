export interface GrupoInventario {
  id: string;
  nombre: string;
  origen: 'joget' | 'app';
  createdAt: string | null;
  createdBy: string | null;
}

export const MAX_LARGO_NOMBRE_GRUPO = 60;

export function normalizarNombreGrupo(nombre: string): string {
  return nombre.replace(/\s+/g, ' ').trim();
}

export function claveNombreGrupo(nombre: string): string {
  return normalizarNombreGrupo(nombre).toLocaleLowerCase('es');
}

export function compararNombresGrupo(a: string, b: string): number {
  return a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
}
