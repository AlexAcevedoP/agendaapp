import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { normalizarEtiqueta } from "@/lib/tags-servicio";

export const runtime = 'nodejs';

const MAX_NOMBRE = 80;

export async function GET(req: NextRequest) {
  try {
    const pool = getDbPool();
    const todos = req.nextUrl.searchParams.get("todos") === "1";

    const query = todos
      ? `
      SELECT id, c_sig_name, COALESCE(c_active = 'true', 0) AS activo
      FROM app_fd_sig_cot
      ORDER BY c_sig_name ASC
    `
      : `
      SELECT id, c_sig_name
      FROM app_fd_sig_cot
      WHERE c_active = "true"
      ORDER BY c_sig_name ASC
    `;

    const [result] = await pool.query(query);
    const users = todos
      ? (result as any[]).map((u) => ({ id: u.id, c_sig_name: u.c_sig_name, activo: Number(u.activo) === 1 }))
      : (result as any[]);

    return NextResponse.json({
      success: true,
      users: users
    });

  } catch (err: any) {
    console.error("/api/agendas-asesorias/cotizado-por/users GET error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const usuario = await autenticarPanel(req, "agendas-asesorias");
  if (esErrorPanel(usuario)) return NextResponse.json({ error: usuario.error }, { status: usuario.status });

  const body = await req.json().catch(() => ({}));
  const nombre = String(body?.nombre ?? "").replace(/\s+/g, " ").trim();
  if (!/[\p{L}\p{N}]/u.test(nombre)) {
    return NextResponse.json({ error: "Escribe el nombre de la persona" }, { status: 400 });
  }
  if (nombre.length > MAX_NOMBRE) {
    return NextResponse.json({ error: `El nombre puede tener hasta ${MAX_NOMBRE} caracteres` }, { status: 400 });
  }
  if ([...nombre].some((c) => (c.codePointAt(0) ?? 0) > 0xffff)) {
    return NextResponse.json({ error: "El nombre no puede llevar emojis" }, { status: 400 });
  }

  try {
    const pool = getDbPool();
    const [filas] = await pool.query(
      `SELECT id, c_sig_name, COALESCE(c_active = 'true', 0) AS activo FROM app_fd_sig_cot`
    );
    const clave = normalizarEtiqueta(nombre);
    const igual = (filas as any[]).find((f) => normalizarEtiqueta(String(f.c_sig_name ?? "")) === clave);
    const autor = usuario.nombre || usuario.email;

    if (igual && Number(igual.activo) === 1) {
      return NextResponse.json({ error: `«${igual.c_sig_name}» ya está en la lista` }, { status: 409 });
    }

    if (igual) {
      await pool.query(
        `UPDATE app_fd_sig_cot SET c_active = 'true', dateModified = NOW(), modifiedBy = ?, modifiedByName = ? WHERE id = ?`,
        [usuario.email, autor, igual.id]
      );
      return NextResponse.json({ usuario: { id: igual.id, c_sig_name: igual.c_sig_name, activo: true }, restaurado: true });
    }

    const id = randomUUID();
    await pool.query(
      `INSERT INTO app_fd_sig_cot
         (id, dateCreated, dateModified, createdBy, createdByName, modifiedBy, modifiedByName, c_sig_name, c_active)
       VALUES (?, NOW(), NOW(), ?, ?, ?, ?, ?, 'true')`,
      [id, usuario.email, autor, usuario.email, autor, nombre]
    );
    return NextResponse.json({ usuario: { id, c_sig_name: nombre, activo: true }, restaurado: false }, { status: 201 });
  } catch (err) {
    console.error("/api/agendas-asesorias/cotizado-por/users POST error:", err);
    return NextResponse.json({ error: "No se pudo agregar a la persona" }, { status: 500 });
  }
}
