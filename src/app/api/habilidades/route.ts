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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      id,
      createdBy = "admin",
      dateCreated,
      modifiedBy,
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

    if (!id) {
      return NextResponse.json({ message: "Falta 'id' (id de Alegra)" }, { status: 400 });
    }

    const toSN = (v: any) => (v === true || v === "si" ? "si" : "no");

    const payload = {
      id,
      createdBy,
      dateCreated: dateCreated || formatDateTime(new Date()),
      modifiedBy: modifiedBy || createdBy,
      dateModified: dateModified || formatDateTime(new Date()),
      c_registro_asistencia: toSN(c_registro_asistencia),
      c_actas: toSN(c_actas),
      c_asamblea_virtual: toSN(c_asamblea_virtual),
      c_conexion: toSN(c_conexion),
      c_operario_sonido: toSN(c_operario_sonido),
      c_conductor: toSN(c_conductor),
      c_soporte: toSN(c_soporte),
      c_deco_navidad: toSN(c_deco_navidad),
    } as const;

    const pool = getDbPool();

    const sql = `INSERT INTO app_fd_0_2_1_habilidades
      (id, dateCreated, createdBy, dateModified, modifiedBy, c_registro_asistencia, c_actas, c_asamblea_virtual, c_conexion, c_operario_sonido, c_conductor, c_soporte, c_deco_navidad)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const params = [
      payload.id,
      payload.dateCreated,
      payload.createdBy,
      payload.dateModified,
      payload.modifiedBy,
      payload.c_registro_asistencia,
      payload.c_actas,
      payload.c_asamblea_virtual,
      payload.c_conexion,
      payload.c_operario_sonido,
      payload.c_conductor,
      payload.c_soporte,
      payload.c_deco_navidad,
    ];

    await pool.execute(sql, params);

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("/api/habilidades POST error", err);
    return NextResponse.json({ message: err?.message || "Internal error" }, { status: 500 });
  }
}
