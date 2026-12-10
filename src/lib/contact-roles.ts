export const ROLES_OPERATIVOS = ["Temporales", "Conductores"] as const;

export type RolOperativo = (typeof ROLES_OPERATIVOS)[number];

export function normalizeRolOperativo(value: unknown): RolOperativo | null {
  const trimmed = value == null ? "" : String(value).trim();
  if (!trimmed) return null;
  return (
    ROLES_OPERATIVOS.find((r) => r.toLowerCase() === trimmed.toLowerCase()) ?? null
  );
}
