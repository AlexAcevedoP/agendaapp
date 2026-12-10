import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function PUT(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: cotId } = await params;
        const body = await req.json();
        const { c_eleccion_servicio } = body;

        if (typeof c_eleccion_servicio !== 'string') {
            return NextResponse.json(
                { error: true, message: "Eleccion de servicio must be a string" },
                { status: 400 }
            );
        }

        const pool = getDbPool();

        const query = `
      UPDATE app_fd_sol_cot_service
      SET c_eleccion_servicio = ?
      WHERE id = ?
    `;

        await pool.query(query, [c_eleccion_servicio, cotId]);

        return NextResponse.json({
            success: true,
            message: "Eleccion de servicio updated successfully",
            c_eleccion_servicio
        });
    } catch (err: any) {
        console.error("/api/agendas-asesorias/eleccion-servicio/[id] error:", err);
        return NextResponse.json(
            { error: true, message: err.message },
            { status: 500 }
        );
    }
}
