import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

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
      const [res] = await connection.query(
        `DELETE FROM app_fd_alegra_contacts WHERE id = ?`,
        [id]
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
