import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyControlPagosChange } from "@/../lib/notify-control-pagos";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const pool = getDbPool();
    const { searchParams } = new URL(req.url);

    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const pageSize = Math.max(1, Math.min(100, Number(searchParams.get('pageSize')) || 20));
    const offset = (page - 1) * pageSize;
    const search = searchParams.get('search') || '';

    const conditions: string[] = ['pc.deleted_at IS NOT NULL'];
    const params: any[] = [];

    if (search) {
      conditions.push('(pc.prestador_nombre LIKE ? OR pc.alegra_bill_number LIKE ? OR pc.unidad LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const [[countResult]]: any = await pool.query(
      `SELECT COUNT(*) as total FROM payments_control pc ${whereClause}`,
      params
    );
    const total = countResult?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    const [rows]: any = await pool.query(
      `SELECT pc.*, cor.name AS corte_name FROM payments_control pc
      LEFT JOIN cortes cor ON cor.id = pc.corte_id
      ${whereClause}
      ORDER BY pc.deleted_at DESC
      LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    const data = rows.map((row: any) => ({
      control_id: row.id,
      alegra_bill_id: row.alegra_bill_id || '',
      documento_soporte: row.alegra_bill_number || '—',
      documento_pago: row.alegra_payment_number || '—',
      prestador_servicio: row.prestador_nombre || '—',
      unidad: row.unidad || '',
      valor_cdc: parseFloat(row.valor_total) || 0,
      banco_destino: row.banco_destino || '',
      corte_name: row.corte_name || null,
      deleted_at: row.deleted_at,
      created_at: row.created_at,
    }));

    return NextResponse.json({ data, page, pageSize, total, totalPages });
  } catch (e: any) {
    console.error('Error en GET /api/control-pagos/trash:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const pool = getDbPool();
    const { action, ids } = await req.json();

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'ids es requerido' }, { status: 400 });
    }

    const placeholders = ids.map(() => '?').join(',');

    if (action === 'restore') {
      await pool.query(
        `UPDATE payments_control SET deleted_at = NULL WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`,
        ids
      );
      notifyControlPagosChange();
      return NextResponse.json({ success: true, restored: ids.length });
    }

    if (action === 'permanent-delete') {
      await pool.query(
        `DELETE FROM payments_control WHERE id IN (${placeholders}) AND deleted_at IS NOT NULL`,
        ids
      );
      notifyControlPagosChange();
      return NextResponse.json({ success: true, deleted: ids.length });
    }

    return NextResponse.json({ error: 'Acción no válida. Use restore o permanent-delete' }, { status: 400 });
  } catch (e: any) {
    console.error('Error en POST /api/control-pagos/trash:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
