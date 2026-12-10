export type NumeroCuenta = { id: string; n: number };

export function parsearNumero(raw: string): NumeroCuenta | null {
  let texto = raw ?? "";
  try {
    texto = decodeURIComponent(texto);
  } catch {}
  const limpio = texto.trim().toUpperCase().replace(/\s+/g, "");
  const m = limpio.match(/^(?:CC[-_]?)?(\d{1,9})$/);
  if (!m) return null;
  return { id: `CC-${m[1]}`, n: Number(m[1]) };
}

export const MATCH_NUMERO_SQL = `(
  ? = %ALIAS%id
  OR (%ALIAS%id REGEXP '^CC-[0-9]+$'
      AND CAST(SUBSTRING_INDEX(%ALIAS%id, '-', -1) AS UNSIGNED) = ?)
)`;

export function matchNumeroSql(alias = ""): string {
  const prefijo = alias ? `${alias}.` : "";
  return MATCH_NUMERO_SQL.replace(/%ALIAS%/g, prefijo);
}
