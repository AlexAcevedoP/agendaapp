export interface CoeficientesCotizacion {
  cotizacion: string;
  usuarios: number;
  sinCoeficiente: number;
  total: number;
}

export type EstadoCoeficientes =
  | { tipo: "vacio" }
  | { tipo: "completo" }
  | { tipo: "falta"; diferencia: number }
  | { tipo: "excede"; diferencia: number };

export const META_COEFICIENTES = 100;

export const CAMPO_COEFICIENTE = "propertyCoefficient";

export function redondearCoeficiente(valor: number): number {
  const redondeado = Math.round(valor * 1e6) / 1e6;
  return Object.is(redondeado, -0) ? 0 : redondeado;
}

export function leerCoeficiente(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== "string") return null;
  let texto = valor.replace(/[\s%]/g, "");
  const coma = texto.lastIndexOf(",");
  const punto = texto.lastIndexOf(".");
  if (coma !== -1 && punto !== -1) {
    texto = coma > punto ? texto.replace(/\./g, "").replace(",", ".") : texto.replace(/,/g, "");
  } else if (coma !== -1) {
    texto = texto.replace(",", ".");
  }
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(texto)) return null;
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : null;
}

export function resumirCoeficientes(cotizacion: string, valores: readonly unknown[]): CoeficientesCotizacion {
  let suma = 0;
  let sinCoeficiente = 0;
  for (const valor of valores) {
    const coeficiente = leerCoeficiente(valor);
    if (coeficiente === null) sinCoeficiente += 1;
    else suma += coeficiente;
  }
  return { cotizacion, usuarios: valores.length, sinCoeficiente, total: redondearCoeficiente(suma) };
}

export function estadoCoeficientes(datos: Pick<CoeficientesCotizacion, "usuarios" | "total">): EstadoCoeficientes {
  if (datos.usuarios === 0) return { tipo: "vacio" };
  const diferencia = redondearCoeficiente(META_COEFICIENTES - datos.total);
  if (diferencia === 0) return { tipo: "completo" };
  return diferencia > 0 ? { tipo: "falta", diferencia } : { tipo: "excede", diferencia: -diferencia };
}

export function formatearCoeficiente(valor: number): string {
  return `${valor.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 6 })} %`;
}
