import locations from "@/data/colombia-locations.json";
import type { RolOperativo } from "@/lib/contact-roles";
import type { Conductor } from "@/lib/rutas";

export const ROL_CONDUCTOR: RolOperativo = "Conductores";

export interface DatosNuevoConductor {
  nombre: string;
  apellidos: string;
  documento: string;
  correo: string;
  celular: string;
  direccion: string;
  departamento: string;
  ciudad: string;
}

export type CampoConductor = keyof DatosNuevoConductor;
export type ErroresConductor = Partial<Record<CampoConductor, string>>;

export interface ResultadoAltaConductor {
  conductor: Conductor;
  yaEraConductor: boolean;
  alegra: { id: string; existia: boolean };
  acceso: { existia: boolean };
  avisos: string[];
}

const UBICACIONES = locations as Array<{ department: string; cities: string[] }>;

export const DEPARTAMENTOS = UBICACIONES.map((l) => l.department);

export function ciudadesDe(departamento: string): string[] {
  return UBICACIONES.find((l) => l.department === departamento)?.cities ?? [];
}

function limpiarTexto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim().replace(/\s+/g, " ") : "";
}

export function normalizarDocumento(valor: unknown): string {
  return typeof valor === "string" || typeof valor === "number"
    ? String(valor).replace(/[\s.-]/g, "")
    : "";
}

export function normalizarCelular(valor: unknown): string {
  let digitos = typeof valor === "string" || typeof valor === "number" ? String(valor).replace(/\D/g, "") : "";
  if (digitos.length === 12 && digitos.startsWith("57")) digitos = digitos.slice(2);
  return digitos;
}

const NOMBRE = /^\p{L}[\p{L}\p{M}' ’.-]*$/u;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validarNombre(valor: string, que: string): string | undefined {
  if (!valor) return `Escribe ${que}`;
  if (valor.length < 2 || valor.length > 80) return "Debe tener entre 2 y 80 caracteres";
  if (!NOMBRE.test(valor)) return "Solo letras y espacios";
  return undefined;
}

export function validarNuevoConductor(
  body: unknown
): { data: DatosNuevoConductor } | { errores: ErroresConductor } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const errores: ErroresConductor = {};

  const nombre = limpiarTexto(b.nombre);
  const errorNombre = validarNombre(nombre, "el nombre");
  if (errorNombre) errores.nombre = errorNombre;

  const apellidos = limpiarTexto(b.apellidos);
  const errorApellidos = validarNombre(apellidos, "los apellidos");
  if (errorApellidos) errores.apellidos = errorApellidos;

  const documento = normalizarDocumento(b.documento);
  if (!documento) errores.documento = "Escribe el número de documento";
  else if (!/^\d+$/.test(documento)) errores.documento = "Solo números";
  else if (documento.length < 6 || documento.length > 15) errores.documento = "Debe tener entre 6 y 15 números";

  const correo = typeof b.correo === "string" ? b.correo.trim().toLowerCase() : "";
  if (!correo) errores.correo = "Escribe el correo";
  else if (correo.length > 120 || !CORREO.test(correo)) errores.correo = "Revisa el correo: no es válido";

  const celular = normalizarCelular(b.celular);
  if (!celular) errores.celular = "Escribe el celular";
  else if (!/^3\d{9}$/.test(celular)) errores.celular = "Debe ser un celular de 10 números que empiece por 3";

  const direccion = limpiarTexto(b.direccion);
  if (!direccion) errores.direccion = "Escribe la dirección";
  else if (direccion.length < 5 || direccion.length > 200) errores.direccion = "Debe tener entre 5 y 200 caracteres";

  const departamento = limpiarTexto(b.departamento);
  const ciudad = limpiarTexto(b.ciudad);
  if (!DEPARTAMENTOS.includes(departamento)) {
    errores.departamento = "Elige el departamento";
    errores.ciudad = "Elige primero el departamento";
  } else if (!ciudadesDe(departamento).includes(ciudad)) {
    errores.ciudad = "Elige la ciudad";
  }

  if (Object.keys(errores).length > 0) return { errores };
  return { data: { nombre, apellidos, documento, correo, celular, direccion, departamento, ciudad } };
}
