import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = "nodejs";

export async function PUT(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idRaw = searchParams.get("id");
    const id = idRaw ? Number(idRaw) : NaN;
    if (!id || Number.isNaN(id)) {
      return NextResponse.json(
        { ok: false, message: "ID inválido o faltante" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const nuevoAumento = body?.nuevoAumento != null ? Number(body.nuevoAumento) : NaN;
    const aumentoAnterior = body?.aumentoAnterior != null ? Number(body.aumentoAnterior) : 0;
    const notaPersonalizadaRaw = typeof body?.nota === "string" ? body.nota.trim() : "";

    if (Number.isNaN(nuevoAumento)) {
      return NextResponse.json(
        { ok: false, message: "nuevoAumento es requerido" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const notaPorDefecto = `Aumento salarial de ${aumentoAnterior || 0} a ${nuevoAumento}`;
    const nota = notaPersonalizadaRaw || notaPorDefecto;

    const [result]: any = await pool.query(
      `UPDATE empleados_contratos
         SET aumento = ?,
             historial_aumentos = CONCAT(
               IFNULL(historial_aumentos, ''),
               CASE WHEN historial_aumentos IS NULL OR historial_aumentos = '' THEN '' ELSE '\n' END,
               DATE_FORMAT(NOW(), '%Y-%m-%d'), ' - ', ?
             )
       WHERE id = ?`,
      [nuevoAumento, nota, id]
    );

    if (!result || (result.affectedRows ?? 0) === 0) {
      return NextResponse.json(
        { ok: false, message: "Contrato no encontrado" },
        { status: 404 }
      );
    }

    const [rows]: any = await pool.query(
      `SELECT historial_aumentos AS historialAumentos
         FROM empleados_contratos
        WHERE id = ?
        LIMIT 1`,
      [id]
    );

    const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    const historialAumentos: string | null = row?.historialAumentos ?? null;

    return NextResponse.json({ ok: true, historialAumentos });
  } catch (err: any) {
    console.error("/api/contratos/empleados/aumento PUT error:", err);
    return NextResponse.json(
      { ok: false, message: err?.message || "Error actualizando aumento" },
      { status: 500 }
    );
  }
}
