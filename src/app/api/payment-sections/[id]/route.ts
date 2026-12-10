import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../../lib/notify-programacion-pagos";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });

    const url = new URL(req.url);
    const targetSectionId = url.searchParams.get("moveTo");

    const pool = getDbPool();

    try {
      const [fks]: any = await pool.query(
        `SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'payments'
         AND COLUMN_NAME = 'section_id' AND REFERENCED_TABLE_NAME IS NOT NULL`
      );
      for (const fk of fks) {
        await pool.query(`ALTER TABLE payments DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
      }
      await pool.query(`ALTER TABLE payments MODIFY COLUMN section_id INT NULL DEFAULT NULL`);
    } catch {}

    await pool.query(
      `UPDATE payments SET section_id = NULL WHERE section_id = ?`,
      [id]
    );

    await pool.query(`DELETE FROM payment_sections WHERE id = ?`, [id]);
    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ ok: true, movedTo: targetSectionId ? Number(targetSectionId) : null });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });

    const body = await req.json();
    const { dateLabel } = body as { dateLabel?: string };
    if (!dateLabel || !dateLabel.trim()) {
      return NextResponse.json({ error: "dateLabel es requerido" }, { status: 400 });
    }

    const pool = getDbPool();
    await pool.query(`UPDATE payment_sections SET date_label = ? WHERE id = ?`, [dateLabel.trim(), id]);
    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ id, dateLabel });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
