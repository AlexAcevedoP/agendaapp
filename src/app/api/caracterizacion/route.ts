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
      c_moto,
      c_coronita,
      c_casa,
      c_persona,
      c_persona_nueva,
      c_bolso,
      c_grabacion,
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
      c_moto: toSN(c_moto),
      c_coronita: toSN(c_coronita),
      c_casa: toSN(c_casa),
      c_persona: toSN(c_persona),
      c_persona_nueva: toSN(c_persona_nueva),
      c_bolso: toSN(c_bolso),
      c_grabacion: toSN(c_grabacion),
    } as const;

    const pool = getDbPool();

    const sql = `INSERT INTO app_fd_0_2_1_habilidades
      (id, dateCreated, createdBy, dateModified, modifiedBy, c_moto, c_coronita, c_casa, c_persona, c_persona_nueva, c_bolso, c_grabacion)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const params = [
      payload.id,
      payload.dateCreated,
      payload.createdBy,
      payload.dateModified,
      payload.modifiedBy,
      payload.c_moto,
      payload.c_coronita,
      payload.c_casa,
      payload.c_persona,
      payload.c_persona_nueva,
      payload.c_bolso,
      payload.c_grabacion,
    ];

    await pool.execute(sql, params);

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("/api/caracterizacion POST error", err);
    return NextResponse.json({ message: err?.message || "Internal error" }, { status: 500 });
  }
}
