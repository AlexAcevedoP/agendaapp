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
    const motivoRaw = typeof body?.motivo === "string" ? body.motivo.trim() : "";

    if (!motivoRaw) {
      return NextResponse.json(
        { ok: false, message: "El motivo es obligatorio" },
        { status: 400 }
      );
    }

    const pool = getDbPool();

    const [rows]: any = await pool.query(
      `SELECT 
         finaliza_contrato,
         segundo_contrato_inicio,
         segundo_contrato_fin,
         tercer_contrato_inicio,
         tercer_contrato_fin
       FROM empleados_contratos
       WHERE id = ?
       LIMIT 1`,
      [id]
    );

    if (!rows || rows.length === 0) {
      return NextResponse.json(
        { ok: false, message: "Empleado no encontrado" },
        { status: 404 }
      );
    }

    const emp = rows[0];

    let campoFin: string;
    let campoMotivo: string;
    let numeroContrato: number;

    if (!emp.finaliza_contrato) {
      campoFin = "finaliza_contrato";
      campoMotivo = "motivo_renuncia";
      numeroContrato = 1;
    } else if (emp.segundo_contrato_inicio && !emp.segundo_contrato_fin) {
      campoFin = "segundo_contrato_fin";
      campoMotivo = "segundo_contrato_motivo";
      numeroContrato = 2;
    } else if (emp.tercer_contrato_inicio && !emp.tercer_contrato_fin) {
      campoFin = "tercer_contrato_fin";
      campoMotivo = "tercer_contrato_motivo";
      numeroContrato = 3;
    } else {
      return NextResponse.json(
        { ok: false, message: "No hay un contrato activo para terminar" },
        { status: 400 }
      );
    }

    const [result]: any = await pool.query(
      `UPDATE empleados_contratos
          SET ${campoFin} = CURDATE(),
              ${campoMotivo} = ?
        WHERE id = ?`,
      [motivoRaw, id]
    );

    if (!result || (result.affectedRows ?? 0) === 0) {
      return NextResponse.json(
        { ok: false, message: "Error terminando contrato" },
        { status: 500 }
      );
    }

    const [updatedRows]: any = await pool.query(
      `SELECT 
         finaliza_contrato AS finalizaContrato,
         motivo_renuncia AS motivoRenuncia,
         segundo_contrato_fin AS segundoContratoFin,
         segundo_contrato_motivo AS segundoContratoMotivo,
         tercer_contrato_fin AS tercerContratoFin,
         tercer_contrato_motivo AS tercerContratoMotivo
       FROM empleados_contratos
       WHERE id = ?
       LIMIT 1`,
      [id]
    );

    const updated = updatedRows?.[0] || {};

    return NextResponse.json({
      ok: true,
      message: `Contrato #${numeroContrato} finalizado exitosamente`,
      numeroContrato,
      finalizaContrato: updated.finalizaContrato,
      motivoRenuncia: updated.motivoRenuncia,
      segundoContratoFin: updated.segundoContratoFin,
      segundoContratoMotivo: updated.segundoContratoMotivo,
      tercerContratoFin: updated.tercerContratoFin,
      tercerContratoMotivo: updated.tercerContratoMotivo,
    });
  } catch (err: any) {
    console.error("/api/contratos/empleados/terminar PUT error:", err);
    return NextResponse.json(
      { ok: false, message: err?.message || "Error terminando contrato" },
      { status: 500 }
    );
  }
}
