import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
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
        const fechaInicio = typeof body?.fechaInicio === "string" ? body.fechaInicio.trim() : "";

        if (!fechaInicio) {
            return NextResponse.json(
                { ok: false, message: "Fecha de inicio requerida" },
                { status: 400 }
            );
        }

        const pool = getDbPool();

        const [rows]: any = await pool.query(
            `SELECT 
         finaliza_contrato,
         segundo_contrato_inicio,
         segundo_contrato_fin,
         tercer_contrato_inicio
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

        const empleado = rows[0];

        if (!empleado.finaliza_contrato) {
            return NextResponse.json(
                { ok: false, message: "El primer contrato debe estar finalizado antes de re-contratar" },
                { status: 400 }
            );
        }

        let campoInicio: string;
        let numeroContrato: number;

        if (!empleado.segundo_contrato_inicio) {
            campoInicio = "segundo_contrato_inicio";
            numeroContrato = 2;
        } else if (empleado.segundo_contrato_fin && !empleado.tercer_contrato_inicio) {
            campoInicio = "tercer_contrato_inicio";
            numeroContrato = 3;
        } else if (!empleado.segundo_contrato_fin) {
            return NextResponse.json(
                { ok: false, message: "El segundo contrato debe estar finalizado antes de crear el tercero" },
                { status: 400 }
            );
        } else {
            return NextResponse.json(
                { ok: false, message: "Ya se alcanzó el límite de 3 contratos para este empleado" },
                { status: 400 }
            );
        }

        await pool.query(
            `UPDATE empleados_contratos SET ${campoInicio} = ? WHERE id = ?`,
            [fechaInicio, id]
        );

        return NextResponse.json({
            ok: true,
            message: `Contrato #${numeroContrato} creado exitosamente`,
            numeroContrato,
            fechaInicio,
        });

    } catch (err: any) {
        console.error("/api/contratos/empleados/recontratar POST error:", err);
        return NextResponse.json(
            { ok: false, message: err?.message || "Error re-contratando empleado" },
            { status: 500 }
        );
    }
}
