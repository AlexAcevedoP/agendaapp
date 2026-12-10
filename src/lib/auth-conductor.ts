import { appagendaAuth } from "@/../lib/firebase-admin-appagenda";
import { getDbPool } from "@/lib/db";

export interface ConductorAutenticado {
  contactId: string;
  nombre: string | null;
  email: string;
}

export interface ErrorAuth {
  error: string;
  status: number;
}

export function esErrorAuth(v: ConductorAutenticado | ErrorAuth): v is ErrorAuth {
  return (v as ErrorAuth).status !== undefined;
}

export async function autenticarConductor(
  request: Request
): Promise<ConductorAutenticado | ErrorAuth> {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { error: "Falta el encabezado Authorization: Bearer <idToken>", status: 401 };
  }

  let email: string | null = null;
  try {
    const decoded = await appagendaAuth.verifyIdToken(match[1].trim());
    email = (decoded.email || "").trim().toLowerCase() || null;
  } catch {
    return { error: "Token inválido o vencido", status: 401 };
  }

  if (!email) {
    return { error: "El token no trae correo asociado", status: 403 };
  }

  try {
    const pool = getDbPool();
    const [rows] = await pool.query(
      `SELECT
         id,
         COALESCE(
           NULLIF(TRIM(c_full_name), ''),
           NULLIF(TRIM(CONCAT(COALESCE(c_name, ''), ' ', COALESCE(c_apellidos, ''))), '')
         ) AS nombre
       FROM app_fd_alegra_contacts
       WHERE LOWER(TRIM(c_email)) = ?
         AND is_deleted = 0
         AND TRIM(c_role) = 'Conductores'
       LIMIT 1`,
      [email]
    );
    const row = (rows as any[])[0];
    if (!row) {
      return { error: "Tu usuario no está habilitado como conductor", status: 403 };
    }
    return { contactId: String(row.id), nombre: row.nombre ?? null, email };
  } catch (error) {
    const err = error as Error;
    console.error("autenticarConductor error:", err);
    return { error: "Error validando el conductor", status: 500 };
  }
}

const ORIGENES_PERMITIDOS = [
  "https://prestadoresca.web.app",
  "https://prestadoresca.firebaseapp.com",
  "http://localhost:3000",
  "http://localhost:5173",
];

export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") || "";
  const permitido = ORIGENES_PERMITIDOS.includes(origin);
  return {
    "Access-Control-Allow-Origin": permitido ? origin : ORIGENES_PERMITIDOS[0],
    "Access-Control-Allow-Methods": "GET, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function respuestaPreflight(request: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}
