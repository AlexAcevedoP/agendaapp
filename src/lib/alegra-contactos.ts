import { computeNitDv } from "@/lib/nit-dv";

const URL_POR_DEFECTO = "https://api.alegra.com/api/v1/contacts";
const TIMEOUT_MS = 10_000;

export interface ContactoAlegra {
  id: number | string;
  email?: string | null;
  identification?: string | { number?: string | number } | null;
  identificationObject?: { number?: string | number; type?: string; dv?: string | number } | null;
  kindOfPerson?: string | null;
  status?: string | null;
  type?: string[] | string | null;
}

export class ErrorAlegra extends Error {}

function configuracion() {
  const usuario = process.env.NEXT_PUBLIC_ALEGRA_APP_API_USER;
  const token = process.env.NEXT_PUBLIC_ALEGRA_APP_API_TOKEN;
  if (!usuario || !token) {
    throw new ErrorAlegra("Las credenciales de Alegra no están configuradas en el servidor.");
  }
  const base = (process.env.NEXT_PUBLIC_ALEGRA_APP_API_URL || URL_POR_DEFECTO).replace(/\/+$/, "");
  return { base, authorization: `Basic ${Buffer.from(`${usuario}:${token}`).toString("base64")}` };
}

const soloDigitos = (valor: unknown): string =>
  typeof valor === "string" || typeof valor === "number" ? String(valor).replace(/\D/g, "") : "";

export function documentoDeContactoAlegra(contacto: ContactoAlegra): string {
  const desdeObjeto = soloDigitos(contacto.identificationObject?.number);
  if (desdeObjeto) return desdeObjeto;
  const { identification } = contacto;
  return typeof identification === "object" && identification !== null
    ? soloDigitos(identification.number)
    : soloDigitos(identification);
}

export function avisosDeContactoAlegra(contacto: ContactoAlegra): string[] {
  const avisos: string[] = [];
  if (contacto.status && contacto.status !== "active") {
    avisos.push(`El contacto ${contacto.id} está inactivo en Alegra: actívalo allá para poder pagarle.`);
  }
  const tipos = Array.isArray(contacto.type) ? contacto.type : contacto.type ? [contacto.type] : [];
  if (tipos.length > 0 && !tipos.includes("provider")) {
    avisos.push(`El contacto ${contacto.id} no está marcado como proveedor en Alegra.`);
  }
  return avisos;
}

export async function buscarContactosAlegraPorDocumento(documento: string): Promise<ContactoAlegra[]> {
  const { base, authorization } = configuracion();
  const url = `${base}?${new URLSearchParams({ identification: documento, limit: "30" })}`;

  let respuesta: Response;
  try {
    respuesta = await fetch(url, {
      headers: { Accept: "application/json", Authorization: authorization },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    console.error("Alegra (buscar contacto) no respondió:", (error as Error)?.message);
    throw new ErrorAlegra("Alegra no respondió. Intenta de nuevo en un momento.");
  }
  if (!respuesta.ok) {
    console.error(`Alegra respondió ${respuesta.status} al buscar un documento`);
    throw new ErrorAlegra(`Alegra respondió ${respuesta.status} al buscar el documento. Intenta de nuevo.`);
  }

  const cuerpo: unknown = await respuesta.json().catch(() => null);
  const lista = Array.isArray(cuerpo) ? cuerpo : (cuerpo as { data?: unknown })?.data;
  return (Array.isArray(lista) ? (lista as ContactoAlegra[]) : []).filter(
    (c) => c && c.id != null && documentoDeContactoAlegra(c) === documento
  );
}

export interface DatosContactoAlegra {
  nombre: string;
  apellidos: string;
  documento: string;
  correo: string;
  celular: string;
  direccion: string;
  departamento: string;
  ciudad: string;
}

export async function actualizarNombreContactoAlegra(
  id: string,
  d: { nombre: string; apellidos: string; esEmpresa: boolean }
): Promise<void> {
  const { base, authorization } = configuracion();
  const completo = [d.nombre, d.apellidos].filter(Boolean).join(" ");
  const cuerpo = d.esEmpresa
    ? { name: completo }
    : { name: completo, nameObject: { firstName: d.nombre, lastName: d.apellidos } };

  let respuesta: Response;
  try {
    respuesta = await fetch(`${base}/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: authorization },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error("Alegra (renombrar contacto) no respondió:", (error as Error)?.message);
    throw new ErrorAlegra("Alegra no respondió.");
  }
  if (!respuesta.ok) {
    const json: any = await respuesta.json().catch(() => null);
    console.error(`Alegra respondió ${respuesta.status} al renombrar un contacto:`, json?.code ?? "", json?.message ?? "");
    throw new ErrorAlegra(json?.message || `Alegra respondió ${respuesta.status}.`);
  }
}

export async function crearContactoAlegra(d: DatosContactoAlegra): Promise<ContactoAlegra> {
  const { base, authorization } = configuracion();
  const cuerpo = {
    address: { address: d.direccion, city: d.ciudad, country: "Colombia", department: d.departamento },
    email: d.correo,
    identificationObject: { number: d.documento, type: "NIT", dv: computeNitDv(d.documento) },
    ignoreRepeated: false,
    kindOfPerson: "PERSON_ENTITY",
    name: d.nombre,
    nameObject: { firstName: d.nombre, lastName: d.apellidos },
    phonePrimary: d.celular,
    regime: "SIMPLIFIED_REGIME",
    settings: { sendElectronicDocuments: true },
    statementAttached: true,
    type: "provider",
  };

  let respuesta: Response;
  try {
    respuesta = await fetch(base, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: authorization },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error("Alegra (crear contacto) no respondió:", (error as Error)?.message);
    throw new ErrorAlegra("Alegra no respondió al crear el contacto. Intenta de nuevo: si alcanzó a crearlo, se reutiliza.");
  }

  const json: any = await respuesta.json().catch(() => null);
  if (!respuesta.ok || json?.id == null) {
    console.error(`Alegra respondió ${respuesta.status} al crear un contacto:`, json?.code ?? "", json?.message ?? "");
    throw new ErrorAlegra(`Alegra no creó el contacto: ${json?.message || `respondió ${respuesta.status}`}`);
  }
  return json as ContactoAlegra;
}
