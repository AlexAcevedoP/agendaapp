import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ROLES_OPERATIVOS, type RolOperativo } from "@/lib/contact-roles";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "ID requerido" }, { status: 400 });
  }
  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const [rows] = await connection.query(
        `SELECT * FROM app_fd_alegra_contacts WHERE id = ? LIMIT 1`,
        [id]
      );
      const item = Array.isArray(rows) && rows.length > 0 ? (rows as any)[0] : null;
      if (!item) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
      return NextResponse.json(item);
    } finally {
      try { await connection.release(); } catch {}
    }
  } catch (error) {
    const err = error as Error;
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "ID requerido" }, { status: 400 });
  }

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const now = new Date();
      const user = "system";
      const [res] = await connection.query(
        `UPDATE app_fd_alegra_contacts
         SET is_deleted = 1,
             dateModified = ?,
             modifiedBy = ?,
             modifiedByName = ?
         WHERE id = ?`,
        [now, user, user, id]
      );
      const affected = (res as any)?.affectedRows ?? 0;
      if (affected === 0) {
        return NextResponse.json({ error: "No encontrado" }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    } finally {
      try { await connection.release(); } catch {}
    }
  } catch (error) {
    const err = error as Error;
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}



export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "ID requerido" }, { status: 400 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }

  if (!body || !Object.prototype.hasOwnProperty.call(body, "c_role")) {
    return NextResponse.json({ error: "c_role requerido" }, { status: 400 });
  }

  const raw = body.c_role;
  const trimmed = raw == null ? "" : String(raw).trim();
  const role = trimmed === "" ? null : trimmed;

  if (role !== null && !ROLES_OPERATIVOS.includes(role as RolOperativo)) {
    return NextResponse.json(
      { error: `Rol inválido. Valores permitidos: ${ROLES_OPERATIVOS.join(", ")} o vacío` },
      { status: 400 }
    );
  }

  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      const now = new Date();
      const user = "system";
      const [res] = await connection.query(
        `UPDATE app_fd_alegra_contacts
         SET c_role = ?,
             dateModified = ?,
             modifiedBy = ?,
             modifiedByName = ?
         WHERE id = ? AND is_deleted = 0`,
        [role, now, user, user, id]
      );
      const affected = (res as any)?.affectedRows ?? 0;
      if (affected === 0) {
        return NextResponse.json({ error: "No encontrado" }, { status: 404 });
      }
      return NextResponse.json({ success: true, c_role: role });
    } finally {
      try { await connection.release(); } catch {}
    }
  } catch (error) {
    const err = error as Error;
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
