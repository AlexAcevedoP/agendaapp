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
      c_moto,
      c_coronita,
      c_casa,
      c_persona,
      c_persona_nueva,
      c_bolso,
      c_grabacion,
    } = body || {};

    const toSN = (v: any) => (v === true || v === "si" ? "si" : v === "no" ? "no" : null);

    const fields: string[] = [];
    const params: any[] = [];

    const pairs: Array<[string, any, boolean]> = [
      ["c_moto", toSN(c_moto), c_moto !== undefined],
      ["c_coronita", toSN(c_coronita), c_coronita !== undefined],
      ["c_casa", toSN(c_casa), c_casa !== undefined],
      ["c_persona", toSN(c_persona), c_persona !== undefined],
      ["c_persona_nueva", toSN(c_persona_nueva), c_persona_nueva !== undefined],
      ["c_bolso", toSN(c_bolso), c_bolso !== undefined],
      ["c_grabacion", toSN(c_grabacion), c_grabacion !== undefined],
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
    console.error("/api/caracterizacion/[id] PUT error", err);
    return NextResponse.json({ message: err?.message || "Internal error" }, { status: 500 });
  }
}
