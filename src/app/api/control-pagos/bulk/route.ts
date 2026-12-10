import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyControlPagosChange } from "@/../lib/notify-control-pagos";

export const runtime = 'nodejs';

const BULK_ALLOWED_FIELDS = [
  'banco_destino',
  'inscrito_como',
  'estado',
  'pasa_por_banco',
  'fecha_envio',
  'unidad',
] as const;

export async function PATCH(req: NextRequest) {
  try {
    const pool = getDbPool();
    const body = await req.json();

    const { ids, updates } = body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "Se requiere un array 'ids' con al menos un registro" },
        { status: 400 }
      );
    }

    const cleanIds = ids
      .map((v: any) => Number(v))
      .filter((n: number) => Number.isInteger(n) && n > 0);

    if (cleanIds.length === 0) {
      return NextResponse.json({ error: "No hay ids válidos" }, { status: 400 });
    }

    if (!updates || typeof updates !== 'object') {
      return NextResponse.json(
        { error: "Se requiere un objeto 'updates' con los campos a aplicar" },
        { status: 400 }
      );
    }

    const setClauses: string[] = [];
    const values: any[] = [];

    for (const key of Object.keys(updates)) {
      if (!BULK_ALLOWED_FIELDS.includes(key as any)) continue;

      let value = updates[key];

      if (key === 'inscrito_como' && value === '') value = null;
      if (key === 'estado' && value === '') value = null;
      if (key === 'fecha_envio' && value === '') value = null;
      if (key === 'pasa_por_banco') value = value ? 1 : 0;

      setClauses.push(`${key} = ?`);
      values.push(value);
    }

    if (setClauses.length === 0) {
      return NextResponse.json(
        { error: "No hay campos válidos para actualizar" },
        { status: 400 }
      );
    }

    const placeholders = cleanIds.map(() => '?').join(',');
    values.push(...cleanIds);

    const [result]: any = await pool.query(
      `UPDATE payments_control
       SET ${setClauses.join(', ')}
       WHERE id IN (${placeholders}) AND deleted_at IS NULL`,
      values
    );

    notifyControlPagosChange();

    return NextResponse.json({
      success: true,
      updated: result?.affectedRows ?? cleanIds.length,
      fields: setClauses.length,
    });

  } catch (e: any) {
    console.error('Error en PATCH /api/control-pagos/bulk:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
