import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { ErrorAltaConductor, crearConductor } from "@/lib/alta-conductor";
import { validarNuevoConductor } from "@/lib/nuevo-conductor";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim();

  try {
    const pool = getDbPool();
    const params: any[] = [];
    let where = `WHERE is_deleted = 0 AND TRIM(c_role) = 'Conductores'`;

    if (q) {
      for (const token of q.split(/\s+/).filter(Boolean)) {
        const like = `%${token}%`;
        where += ` AND (
          c_full_name LIKE ? OR c_name LIKE ? OR c_apellidos LIKE ?
          OR c_nit LIKE ? OR id LIKE ?
        )`;
        params.push(like, like, like, like, like);
      }
    }

    const [rows] = await pool.query(
      `SELECT
         id,
         COALESCE(
           NULLIF(TRIM(c_full_name), ''),
           NULLIF(TRIM(CONCAT(COALESCE(c_name, ''), ' ', COALESCE(c_apellidos, ''))), '')
         ) AS nombre,
         NULLIF(TRIM(c_nit), '') AS documento,
         NULLIF(TRIM(c_phone), '') AS telefono,
         NULLIF(TRIM(c_email), '') AS email
       FROM app_fd_alegra_contacts
       ${where}
       ORDER BY nombre ASC
       LIMIT 200`,
      params
    );

    const conductores = (rows as any[]).map((r) => ({
      id: String(r.id),
      nombre: r.nombre || `Contacto ${r.id}`,
      documento: r.documento ?? null,
      telefono: r.telefono ?? null,
      email: r.email ?? null,
    }));

    return NextResponse.json({ conductores, total: conductores.length });
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/conductores GET error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }

  const validado = validarNuevoConductor(body);
  if ("errores" in validado) {
    return NextResponse.json({ error: "Revisa los datos marcados", errores: validado.errores }, { status: 400 });
  }

  try {
    const resultado = await crearConductor(validado.data, auth);
    return NextResponse.json(resultado, { status: resultado.yaEraConductor ? 200 : 201 });
  } catch (error) {
    if (error instanceof ErrorAltaConductor) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("/api/rutas/conductores POST error:", error);
    return NextResponse.json(
      { error: "No fue posible crear el conductor. Intenta de nuevo: lo que ya se creó se reutiliza." },
      { status: 500 }
    );
  }
}
