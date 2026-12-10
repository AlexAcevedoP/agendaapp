import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

function formatDateTime(date: Date) {
  const pad = (n: number) => n.toString().padStart(2, "0");
  const yyyy = date.getFullYear();
  const MM = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${yyyy}-${MM}-${dd} ${hh}:${mm}:${ss}`;
}

export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ message: "Falta 'id' en la ruta" }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const {
      modifiedBy = "admin",
      dateModified,
      c_registro_asistencia,
      c_actas,
      c_asamblea_virtual,
      c_conexion,
      c_operario_sonido,
      c_conductor,
      c_soporte,
      c_deco_navidad,
    } = body || {};

    const toSN = (v: any) => (v === true || v === "si" ? "si" : v === "no" ? "no" : null);

    const fields: string[] = [];
    const params: any[] = [];

    const pairs: Array<[string, any, boolean]> = [
      ["c_registro_asistencia", toSN(c_registro_asistencia), c_registro_asistencia !== undefined],
      ["c_actas", toSN(c_actas), c_actas !== undefined],
      ["c_asamblea_virtual", toSN(c_asamblea_virtual), c_asamblea_virtual !== undefined],
      ["c_conexion", toSN(c_conexion), c_conexion !== undefined],
      ["c_operario_sonido", toSN(c_operario_sonido), c_operario_sonido !== undefined],
      ["c_conductor", toSN(c_conductor), c_conductor !== undefined],
      ["c_soporte", toSN(c_soporte), c_soporte !== undefined],
      ["c_deco_navidad", toSN(c_deco_navidad), c_deco_navidad !== undefined],
    ];

    for (const [col, val, provided] of pairs) {
      if (provided && val !== null) {
        fields.push(`${col} = ?`);
        params.push(val);
      }
    }

    fields.push("modifiedBy = ?");
    params.push(modifiedBy);
    fields.push("dateModified = ?");
    params.push(dateModified || formatDateTime(new Date()));

    if (fields.length === 0) {
      return NextResponse.json({ message: "No hay campos para actualizar" }, { status: 400 });
    }

    const sql = `UPDATE app_fd_0_2_1_habilidades SET ${fields.join(", ")} WHERE id = ?`;
    params.push(id);

    const pool = getDbPool();
    const [result]: any = await pool.execute(sql, params);

    if (result.affectedRows === 0) {
      return NextResponse.json({ message: "No existe registro con ese id" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("/api/habilidades/[id] PUT error", err);
    return NextResponse.json({ message: err?.message || "Internal error" }, { status: 500 });
  }
}
