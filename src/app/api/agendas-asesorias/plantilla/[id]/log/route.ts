import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

async function ensureLogTable(pool: any) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_fd_plantilla_cotizacion_log (
      id VARCHAR(36) PRIMARY KEY,
      item_id VARCHAR(255) NOT NULL,
      action VARCHAR(50) NOT NULL,
      field_changed VARCHAR(100),
      old_value TEXT,
      new_value TEXT,
      modified_by VARCHAR(255) NOT NULL,
      modified_by_name VARCHAR(255) NOT NULL,
      created_at DATETIME DEFAULT NOW(),
      INDEX idx_item_id (item_id),
      INDEX idx_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: itemId } = await params;

    if (!itemId) {
      return NextResponse.json({ error: true, message: "ID de item es requerido" }, { status: 400 });
    }

    const pool = getDbPool();
    await ensureLogTable(pool);

    const [rows] = await pool.query(
      `SELECT * FROM app_fd_plantilla_cotizacion_log
       WHERE item_id = ?
       ORDER BY created_at DESC
       LIMIT 50`,
      [itemId]
    );

    return NextResponse.json({ data: rows, error: false });

  } catch (err: any) {
    console.error(`GET /api/agendas-asesorias/plantilla/${(await params).id}/log error:`, err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
