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
    const dias = body?.dias != null ? Number(body.dias) : NaN;
    const notaRaw = typeof body?.nota === "string" ? body.nota.trim() : "";

    if (Number.isNaN(dias) || dias === 0) {
      return NextResponse.json(
        { ok: false, message: "dias es requerido y no puede ser 0" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const [rowsActuales]: any = await pool.query(
      `SELECT vacaciones_acum AS vacacionesAcum
         FROM empleados_contratos
        WHERE id = ?
        LIMIT 1`,
      [id]
    );

    const actualRow = Array.isArray(rowsActuales) && rowsActuales.length > 0 ? rowsActuales[0] : null;
    if (!actualRow) {
      return NextResponse.json(
        { ok: false, message: "Contrato no encontrado" },
        { status: 404 }
      );
    }

    const vacacionesActuales: number = Number(actualRow.vacacionesAcum ?? 0);
    const nuevoValor = Math.max(vacacionesActuales - dias, 0);

    const notaPorDefecto = `Se descuentan ${dias} día(s). Pasa de ${vacacionesActuales} a ${nuevoValor}.`;
    const nota = notaRaw || notaPorDefecto;

    const [result]: any = await pool.query(
      `UPDATE empleados_contratos
         SET vacaciones_acum = ?,
             historial_vacaciones = CONCAT(
               IFNULL(historial_vacaciones, ''),
               CASE WHEN historial_vacaciones IS NULL OR historial_vacaciones = '' THEN '' ELSE '\n' END,
               DATE_FORMAT(NOW(), '%Y-%m-%d'), ' - ', ?
             )
       WHERE id = ?`,
      [nuevoValor, nota, id]
    );

    if (!result || (result.affectedRows ?? 0) === 0) {
      return NextResponse.json(
        { ok: false, message: "Contrato no encontrado" },
        { status: 404 }
      );
    }

    const [rows]: any = await pool.query(
      `SELECT vacaciones_acum AS vacacionesAcum,
              historial_vacaciones AS historialVacaciones
         FROM empleados_contratos
        WHERE id = ?
        LIMIT 1`,
      [id]
    );

    const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;

    return NextResponse.json({
      ok: true,
      vacacionesAcum: row?.vacacionesAcum ?? nuevoValor,
      historialVacaciones: row?.historialVacaciones ?? null,
    });
  } catch (err: any) {
    console.error("/api/contratos/empleados/vacaciones PUT error:", err);
    return NextResponse.json(
      { ok: false, message: err?.message || "Error actualizando vacaciones" },
      { status: 500 }
    );
  }
}
