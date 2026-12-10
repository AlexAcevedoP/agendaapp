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

    const pool = getDbPool();

    const [rows]: any = await pool.query(
      `SELECT DATEDIFF(CURDATE(), inicia_contrato) AS diasLaborados,
              historial_vacaciones AS historialVacaciones
         FROM empleados_contratos
        WHERE id = ?
        LIMIT 1`,
      [id]
    );

    const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    if (!row) {
      return NextResponse.json(
        { ok: false, message: "Contrato no encontrado" },
        { status: 404 }
      );
    }

    const diasLaborados: number = row.diasLaborados != null ? Number(row.diasLaborados) : 0;
    const historialTexto: string = row.historialVacaciones ?? "";

    const base = Number(((diasLaborados * 15) / 360).toFixed(2));

    let totalDescontado = 0;
    if (historialTexto) {
      const lineas = historialTexto.split("\n");
      for (const lineaCruda of lineas) {
        const linea = lineaCruda.trim();
        if (!linea) continue;
        if (linea.includes("Recalculo de vacaciones")) continue;

        const match = linea.match(/Se descuentan\s+([0-9]+(?:\.[0-9]+)?)\s*d[ií]a/i);
        if (match) {
          const valor = Number(match[1]);
          if (!Number.isNaN(valor)) {
            totalDescontado += valor;
          }
        }
      }
    }

    const nuevoValor = Math.max(Number((base - totalDescontado).toFixed(2)), 0);

    const [result]: any = await pool.query(
      `UPDATE empleados_contratos
         SET vacaciones_acum = ?
       WHERE id = ?`,
      [nuevoValor, id]
    );

    if (!result || (result.affectedRows ?? 0) === 0) {
      return NextResponse.json(
        { ok: false, message: "Contrato no encontrado" },
        { status: 404 }
      );
    }

    const [rowsFinal]: any = await pool.query(
      `SELECT vacaciones_acum AS vacacionesAcum,
              historial_vacaciones AS historialVacaciones
         FROM empleados_contratos
        WHERE id = ?
        LIMIT 1`,
      [id]
    );

    const rowFinal = Array.isArray(rowsFinal) && rowsFinal.length > 0 ? rowsFinal[0] : null;

    return NextResponse.json({
      ok: true,
      vacacionesAcum: rowFinal?.vacacionesAcum ?? nuevoValor,
      historialVacaciones: rowFinal?.historialVacaciones ?? null,
    });
  } catch (err: any) {
    console.error("/api/contratos/empleados/vacaciones/recalcular PUT error:", err);
    return NextResponse.json(
      { ok: false, message: err?.message || "Error recalculando vacaciones" },
      { status: 500 }
    );
  }
}
