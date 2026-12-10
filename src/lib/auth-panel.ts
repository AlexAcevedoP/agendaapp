import { appagendaAuth, appagendaDb } from "@/../lib/firebase-admin-appagenda";
import { MODULE_ID_TO_NAME, type ModuleId } from "@/types/permissions";

export interface UsuarioPanel {
  email: string;
  nombre: string | null;
  modulos: string[];
  esAdmin: boolean;
}

export interface ErrorPanel {
  error: string;
  status: number;
}

export function esErrorPanel(v: UsuarioPanel | ErrorPanel): v is ErrorPanel {
  return (v as ErrorPanel).status !== undefined;
}

export const SOLO_ADMINISTRADORES: readonly string[] = [];

export async function autenticarPanel(
  request: Request,
  moduleId: string | readonly string[] = "agenda-logistica"
): Promise<UsuarioPanel | ErrorPanel> {
  const permitidos: readonly string[] = typeof moduleId === "string" ? [moduleId] : moduleId;
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return { error: "Tu sesión no se pudo verificar. Vuelve a iniciar sesión.", status: 401 };

  let email: string | null = null;
  let nombre: string | null = null;
  try {
    const decoded = await appagendaAuth.verifyIdToken(match[1].trim());
    email = (decoded.email || "").trim().toLowerCase() || null;
    nombre = typeof decoded.name === "string" && decoded.name.trim() ? decoded.name.trim() : null;
  } catch (error) {
    const err = error as Error & { code?: string };
    console.warn("autenticarPanel: token rechazado:", err?.code ?? "", (err?.message ?? "").slice(0, 200));
    return { error: "Tu sesión venció. Vuelve a iniciar sesión.", status: 401 };
  }
  if (!email) return { error: "La sesión no trae un correo asociado", status: 403 };

  try {
    const snap = await appagendaDb
      .collection("user_permissions")
      .where("email", "==", email)
      .limit(1)
      .get();
    const permiso = snap.empty ? null : snap.docs[0].data();
    if (!permiso || !permiso.isActive) {
      return { error: "Tu cuenta no tiene acceso activo al panel", status: 403 };
    }
    const modulos: unknown[] = Array.isArray(permiso.modules) ? permiso.modules : [];
    if (!permiso.isAdmin && !permitidos.some((m) => modulos.includes(m))) {
      if (permitidos.length === 0) return { error: "Solo un administrador puede hacer este cambio", status: 403 };
      const nombreModulo =
        permitidos.length === 1 ? MODULE_ID_TO_NAME[permitidos[0] as ModuleId] ?? "este módulo" : "este módulo";
      return { error: `No tienes permiso sobre ${nombreModulo}`, status: 403 };
    }
    const nombrePermiso = [permiso.displayName, permiso.name].find(
      (valor): valor is string => typeof valor === "string" && valor.trim() !== ""
    );
    return {
      email,
      nombre: nombre ?? nombrePermiso?.trim() ?? null,
      modulos: modulos.filter((m): m is string => typeof m === "string"),
      esAdmin: !!permiso.isAdmin,
    };
  } catch (error) {
    console.error("autenticarPanel permisos:", error);
    return { error: "No se pudieron verificar tus permisos", status: 500 };
  }
}
