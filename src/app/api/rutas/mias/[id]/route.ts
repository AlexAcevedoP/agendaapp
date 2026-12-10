import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function PATCH() {
  return NextResponse.json(
    { error: "Este endpoint se retiró. Las rutas del conductor se manejan desde la plataforma de prestadores." },
    { status: 410 }
  );
}
