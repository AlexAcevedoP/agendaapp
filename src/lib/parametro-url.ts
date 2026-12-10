export const PARAMETROS_DEL_MODULO = [
  "sub", "vista", "cobros", "cuenta", "inventario", "plan", "reservas",
  "cotizacion", "seccion",
  "detalle", "seccionDetalle",
  "contrato", "contactId", "archivos", "archivo", "envio", "formulario", "hojaVida",
] as const;

export type ParametroDelModulo = (typeof PARAMETROS_DEL_MODULO)[number];

export function reemplazarParametroUrl(clave: string, valor: string | null): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (valor === null) url.searchParams.delete(clave);
  else url.searchParams.set(clave, valor);
  const destino = `${url.pathname}${url.search}${url.hash}`;
  if (destino === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
  window.history.replaceState(null, "", destino);
}
