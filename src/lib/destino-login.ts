const POR_DEFECTO = "/dashboard";
const ORIGEN = "https://appagenda.invalid";

export function destinoTrasLogin(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || /[\\\u0000-\u001f\u007f]/.test(next)) return POR_DEFECTO;
  let url: URL;
  try {
    url = new URL(next, ORIGEN);
  } catch {
    return POR_DEFECTO;
  }
  if (url.origin !== ORIGEN || url.pathname === "/login") return POR_DEFECTO;
  return `${url.pathname}${url.search}${url.hash}`;
}
