import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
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
            `SELECT observaciones FROM empleados_contratos WHERE id = ? LIMIT 1`,
            [id]
        );

        const row = rows?.[0];
        const observacionesText = row?.observaciones || "";

        const observaciones = observacionesText
            .split("\n---\n")
            .map((l: string) => l.trim())
            .filter((l: string) => l.length > 0)
            .map((line: string, index: number) => {
                const firstLineBreak = line.indexOf("\n");
                const firstLine = firstLineBreak > 0 ? line.substring(0, firstLineBreak) : line;
                const restOfLines = firstLineBreak > 0 ? line.substring(firstLineBreak + 1) : "";

                const [fecha, ...resto] = firstLine.split(" - ");
                const textoFirstLine = resto.join(" - ");
                const textoCompleto = restOfLines ? `${textoFirstLine}\n${restOfLines}` : textoFirstLine;

                return {
                    id: index,
                    fecha: fecha || "",
                    texto: textoCompleto || line,
                    original: line,
                };
            });

        return NextResponse.json({ ok: true, data: observaciones });
    } catch (err: any) {
        console.error("/api/contratos/observaciones GET error:", err);
        return NextResponse.json(
            { ok: false, message: err?.message || "Error consultando observaciones" },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const id = body?.id != null ? Number(body.id) : NaN;
        const observacion = typeof body?.observacion === "string" ? body.observacion.trim() : "";

        if (!id || Number.isNaN(id)) {
            return NextResponse.json(
                { ok: false, message: "ID inválido o faltante" },
                { status: 400 }
            );
        }

        if (!observacion) {
            return NextResponse.json(
                { ok: false, message: "La observación no puede estar vacía" },
                { status: 400 }
            );
        }

        const pool = getDbPool();
        const fecha = new Date().toISOString().split("T")[0];
        const nuevaLinea = `${fecha} - ${observacion}`;

        await pool.query(
            `UPDATE empleados_contratos 
       SET observaciones = CASE 
           WHEN observaciones IS NULL OR observaciones = '' THEN ?
           ELSE CONCAT(?, '\n---\n', observaciones)
       END
       WHERE id = ?`,
            [nuevaLinea, nuevaLinea, id]
        );

        const [rows]: any = await pool.query(
            `SELECT observaciones FROM empleados_contratos WHERE id = ? LIMIT 1`,
            [id]
        );

        const observacionesText = rows?.[0]?.observaciones || "";

        return NextResponse.json({ ok: true, observaciones: observacionesText });
    } catch (err: any) {
        console.error("/api/contratos/observaciones POST error:", err);
        return NextResponse.json(
            { ok: false, message: err?.message || "Error creando observación" },
            { status: 500 }
        );
    }
}

export async function PUT(req: NextRequest) {
    try {
        const body = await req.json();
        const id = body?.id != null ? Number(body.id) : NaN;
        const observaciones = typeof body?.observaciones === "string" ? body.observaciones : null;

        if (!id || Number.isNaN(id)) {
            return NextResponse.json(
                { ok: false, message: "ID inválido o faltante" },
                { status: 400 }
            );
        }

        const pool = getDbPool();
        await pool.query(
            `UPDATE empleados_contratos SET observaciones = ? WHERE id = ?`,
            [observaciones, id]
        );

        return NextResponse.json({ ok: true, observaciones });
    } catch (err: any) {
        console.error("/api/contratos/observaciones PUT error:", err);
        return NextResponse.json(
            { ok: false, message: err?.message || "Error actualizando observaciones" },
            { status: 500 }
        );
    }
}
