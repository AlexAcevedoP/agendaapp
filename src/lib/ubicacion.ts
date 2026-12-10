/**
 * Coordenadas a partir de lo que se pega (enlace de Google Maps corto o largo,
 * el texto completo que comparte el celular, o "6.2442, -75.5812") y distancia
 * entre dos puntos.
 *
 * La MISMA lógica vive en Prestadores
 * (`backend/src/pp-ubicacion/utils/ubicacion-utils.ts`), que la usa para la
 * ubicación que registra cada prestador en su perfil: si cambia aquí, tiene que
 * cambiar allá.
 */

import { esEnlaceGoogleMaps } from "./rutas";

export interface Coordenadas {
  lat: number;
  lng: number;
}

export type ErrorUbicacion = "vacio" | "no_es_maps" | "sin_coordenadas" | "fuera_de_colombia";

export type ResultadoUbicacion =
  | { ok: true; coordenadas: Coordenadas; mapaUrl: string | null; fuente: "enlace" | "coordenadas" }
  | { ok: false; error: ErrorUbicacion };

export const MENSAJES_ERROR: Record<ErrorUbicacion, string> = {
  vacio: "Pega el enlace de Google Maps o las coordenadas.",
  no_es_maps: 'Ese enlace no es de Google Maps. En Google Maps toca "Compartir", copia el enlace y pégalo aquí.',
  sin_coordenadas:
    'No pudimos leer el punto de ese enlace. Abre el sitio en Google Maps (que se vea el pin rojo), toca "Compartir" y copia el enlace otra vez, o pega las coordenadas.',
  fuera_de_colombia: "Ese punto queda fuera de Colombia. Revisa que sea el sitio correcto.",
};

/** Caja amplia alrededor de Colombia (incluye San Andrés). Descarta latitud y longitud invertidas. */
export const enColombia = ({ lat, lng }: Coordenadas): boolean =>
  lat >= -4.3 && lat <= 13.6 && lng >= -82 && lng <= -66.8;

const redondear = (n: number): number => Math.round(n * 1e6) / 1e6;

const crear = (lat: string | number, lng: string | number): Coordenadas | null => {
  const c = { lat: Number(lat), lng: Number(lng) };
  if (!Number.isFinite(c.lat) || !Number.isFinite(c.lng)) return null;
  if (Math.abs(c.lat) > 90 || Math.abs(c.lng) > 180) return null;
  return { lat: redondear(c.lat), lng: redondear(c.lng) };
};

const NUM = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
const COORDENADAS_SUELTAS = new RegExp(String.raw`^\s*${NUM}\s*,\s*${NUM}\s*$`);

export const coordenadasDeTexto = (texto: string): Coordenadas | null => {
  const m = texto.match(COORDENADAS_SUELTAS);
  return m ? crear(m[1], m[2]) : null;
};

/**
 * Las columnas `c_latitud` / `c_longitud` de los contactos de Alegra
 * (texto libre). Solo se aceptan si dan un punto dentro de Colombia.
 */
export const coordenadasDeColumnas = (lat: unknown, lng: unknown): Coordenadas | null => {
  const limpio = (v: unknown) => String(v ?? "").trim().replace(",", ".");
  const la = limpio(lat);
  const ln = limpio(lng);
  if (!/^-?\d{1,3}(\.\d+)?$/.test(la) || !/^-?\d{1,3}(\.\d+)?$/.test(ln)) return null;
  const c = crear(la, ln);
  return c && enColombia(c) ? c : null;
};

const esHostGoogle = (url: string): boolean => {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    return (
      u.protocol === "https:" &&
      (host === "maps.app.goo.gl" || host === "goo.gl" || /^([a-z0-9-]+\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host))
    );
  } catch {
    return false;
  }
};

/**
 * Coordenadas escritas en una URL de Google Maps. En orden de exactitud: el pin
 * del sitio (`!3d…!4d…`), un punto pedido (`q=`, `query=`, `ll=`,
 * `/search/lat,lng`) y, por último, el centro del mapa (`@lat,lng`).
 */
export const coordenadasDeUrlMaps = (url: string): Coordenadas | null => {
  let texto = url;
  try {
    texto = decodeURIComponent(url.replace(/\+/g, " "));
  } catch {
    // Un % suelto: se busca en el texto tal cual.
  }

  const pin = [...texto.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)].pop();
  if (pin) return crear(pin[1], pin[2]);

  const patrones = [
    new RegExp(String.raw`[?&](?:q|query|ll|sll|destination|daddr|center)=(?:loc:)?\s*${NUM}\s*,\s*${NUM}(?:[&#\s]|$)`),
    new RegExp(String.raw`/(?:search|place|dir)/\s*${NUM}\s*,\s*${NUM}(?:[/?@&#\s]|$)`),
    new RegExp(String.raw`@${NUM},${NUM}(?:,|$)`),
  ];
  for (const patron of patrones) {
    const m = texto.match(patron);
    if (m) return crear(m[1], m[2]);
  }

  try {
    const seguir = new URL(url).searchParams.get("continue");
    if (seguir && seguir !== url) return coordenadasDeUrlMaps(seguir);
  } catch {
    // No es una URL completa.
  }
  return null;
};

type Fetch = (url: string, init: RequestInit) => Promise<Pick<Response, "status" | "headers">>;

/** Sigue las redirecciones de un enlace corto (solo dominios de Google, máx. 6 saltos). */
export const coordenadasDeEnlaceCorto = async (
  url: string,
  fetchImpl: Fetch = fetch as unknown as Fetch
): Promise<Coordenadas | null> => {
  let actual = url;
  for (let salto = 0; salto < 6; salto++) {
    let respuesta: Pick<Response, "status" | "headers">;
    try {
      respuesta = await fetchImpl(actual, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(6000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; ubicacion-servicios)" },
        cache: "no-store",
      });
    } catch {
      return null;
    }
    const destino = respuesta.headers.get("location");
    if (respuesta.status < 300 || respuesta.status >= 400 || !destino) return null;

    let siguiente: string;
    try {
      siguiente = new URL(destino, actual).href;
    } catch {
      return null;
    }
    const coordenadas = coordenadasDeUrlMaps(siguiente);
    if (coordenadas) return coordenadas;
    if (!esHostGoogle(siguiente)) return null;
    actual = siguiente;
  }
  return null;
};

export const resolverUbicacion = async (entrada: unknown, fetchImpl?: Fetch): Promise<ResultadoUbicacion> => {
  const texto = entrada == null ? "" : String(entrada).trim();
  if (!texto) return { ok: false, error: "vacio" };

  const sueltas = coordenadasDeTexto(texto);
  if (sueltas) {
    return enColombia(sueltas)
      ? { ok: true, coordenadas: sueltas, mapaUrl: null, fuente: "coordenadas" }
      : { ok: false, error: "fuera_de_colombia" };
  }

  const url = texto.match(/https?:\/\/\S+/i)?.[0]?.replace(/^http:/i, "https:");
  if (!url || url.length > 1000 || !esEnlaceGoogleMaps(url)) return { ok: false, error: "no_es_maps" };

  const coordenadas = coordenadasDeUrlMaps(url) ?? (await coordenadasDeEnlaceCorto(url, fetchImpl));
  if (!coordenadas) return { ok: false, error: "sin_coordenadas" };
  if (!enColombia(coordenadas)) return { ok: false, error: "fuera_de_colombia" };

  return { ok: true, coordenadas, mapaUrl: url, fuente: "enlace" };
};

/** Distancia en línea recta (haversine), en km. */
export const distanciaKm = (a: Coordenadas, b: Coordenadas): number => {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** "800 m", "3,4 km", "27 km". */
export const formatearDistancia = (km: number): string => {
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  if (km < 10) return `${km.toLocaleString("es-CO", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km`;
  return `${Math.round(km)} km`;
};

export const enlacePunto = ({ lat, lng }: Coordenadas): string =>
  `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
