import { NextRequest, NextResponse } from "next/server";

import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { getDbPool } from "@/lib/db";
import { MENSAJES_ERROR, resolverUbicacion } from "@/lib/ubicacion";
import {
  borrarUbicacionServicio,
  guardarUbicacionServicio,
  respuestaServicio,
  ubicacionDelServicio,
} from "@/lib/ubicacion-db";

export const runtime = "nodejs";

/** Módulos cuyo calendario tiene la pestaña «Gestión de operarios». */
const MODULOS = ["agenda-rh", "agendas-asesorias", "agenda-logistica"] as const;

const COT = /^(COT-)?[A-Z0-9-]{1,40}$/i;

const cotDe = (v: unknown): string | null => {
  const s = String(v ?? "").trim();
  return s && COT.test(s) ? s : null;
};

export async function GET(req: NextRequest) {
  const cot = cotDe(new URL(req.url).searchParams.get("cot"));
  if (!cot) return NextResponse.json({ ok: false, error: "Falta la cotización" }, { status: 400 });
  try {
    const u = await ubicacionDelServicio(getDbPool(), cot);
    return NextResponse.json({ ok: true, data: respuestaServicio(u) });
  } catch (e) {
    console.error("/api/candelario/servicio/ubicacion GET:", e);
    return NextResponse.json({ ok: false, error: "No se pudo cargar la ubicación del servicio" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const usuario = await autenticarPanel(req, MODULOS);
  if (esErrorPanel(usuario)) return NextResponse.json({ ok: false, error: usuario.error }, { status: usuario.status });

  const body = await req.json().catch(() => null);
  const cot = cotDe(body?.cot);
  if (!cot) return NextResponse.json({ ok: false, error: "Falta la cotización" }, { status: 400 });
  // Confirmar: deja guardada, tal como está, la ubicación que el servicio ya tiene por defecto.
  if (body?.confirmar === true) {
    try {
      const pool = getDbPool();
      const actual = await ubicacionDelServicio(pool, cot);
      if (!actual.coordenadas) {
        return NextResponse.json(
          { ok: false, error: "El servicio no tiene una ubicación en el mapa para confirmar. Pon el enlace de Google Maps." },
          { status: 400 }
        );
      }
      await guardarUbicacionServicio(
        pool,
        cot,
        {
          coordenadas: actual.coordenadas,
          mapaUrl: actual.mapaUrl,
          fuente: actual.fuente === "vinculada" ? (actual.mapaUrl ? "enlace" : "coordenadas") : "confirmada",
        },
        usuario.email
      );
      return NextResponse.json({ ok: true, data: respuestaServicio(await ubicacionDelServicio(pool, cot)) });
    } catch (e) {
      console.error("/api/candelario/servicio/ubicacion PUT confirmar:", e);
      return NextResponse.json({ ok: false, error: "No se pudo confirmar la ubicación del servicio" }, { status: 500 });
    }
  }

  const enlace = String(body?.enlace ?? "").slice(0, 2000);
  const resultado = await resolverUbicacion(enlace);
  if (!resultado.ok) {
    return NextResponse.json({ ok: false, error: MENSAJES_ERROR[resultado.error] }, { status: 400 });
  }

  try {
    const pool = getDbPool();
    await guardarUbicacionServicio(pool, cot, resultado, usuario.email);
    return NextResponse.json({ ok: true, data: respuestaServicio(await ubicacionDelServicio(pool, cot)) });
  } catch (e) {
    console.error("/api/candelario/servicio/ubicacion PUT:", e);
    return NextResponse.json({ ok: false, error: "No se pudo guardar la ubicación del servicio" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const usuario = await autenticarPanel(req, MODULOS);
  if (esErrorPanel(usuario)) return NextResponse.json({ ok: false, error: usuario.error }, { status: usuario.status });

  const cot = cotDe(new URL(req.url).searchParams.get("cot"));
  if (!cot) return NextResponse.json({ ok: false, error: "Falta la cotización" }, { status: 400 });
  try {
    const pool = getDbPool();
    await borrarUbicacionServicio(pool, cot);
    return NextResponse.json({ ok: true, data: respuestaServicio(await ubicacionDelServicio(pool, cot)) });
  } catch (e) {
    console.error("/api/candelario/servicio/ubicacion DELETE:", e);
    return NextResponse.json({ ok: false, error: "No se pudo quitar la ubicación del servicio" }, { status: 500 });
  }
}
