import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { autenticarPanel, esErrorPanel } from "@/lib/auth-panel";
import { cargarRuta, claveDeParada, esClaveDiligencia, esFase, texto, type ChequeoRecogida } from "@/lib/rutas";
import {
  MENSAJE_CHOQUE,
  armarChequeo,
  deshacerFase,
  esChoqueDeConcurrencia,
  horaDeFirma,
  leerConteo,
  registrarFase,
  statusDeError,
  validarRegistroFase,
  type Actor,
  type EvidenciaInput,
} from "@/lib/rutas-fases";
import { equiposPorCotizacion } from "@/lib/rutas-equipos";
import {
  borrarEvidencias,
  subirEvidencias,
  validarArchivos,
  type ArchivoEvidencia,
} from "@/lib/rutas-evidencias-storage";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string; cot: string; fase: string }> };

async function leerParams(params: Params["params"]) {
  const { id: rawId, cot: rawCot, fase } = await params;
  const id = Number(rawId);
  const cot = claveDeParada(decodeURIComponent(rawCot));
  if (!Number.isInteger(id) || id <= 0 || !cot) return null;
  if (!esFase(fase)) return null;
  return { id, cot, fase };
}

async function aBuffer(v: FormDataEntryValue | null): Promise<Buffer | null> {
  if (!v || typeof v === "string") return null;
  return Buffer.from(await v.arrayBuffer());
}

export async function POST(request: Request, { params }: Params) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const p = await leerParams(params);
  if (!p) return NextResponse.json({ error: "Ruta, servicio o fase inválidos" }, { status: 400 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "El registro debe llegar como formulario con archivos" }, { status: 400 });
  }

  const archivos: ArchivoEvidencia[] = [];
  for (const v of form.getAll("fotos")) {
    const buffer = await aBuffer(v);
    if (buffer) archivos.push({ tipo: "foto", buffer });
  }
  const firmas = form.getAll("firma");
  if (firmas.length > 1) return NextResponse.json({ error: "Solo va una firma por fase" }, { status: 400 });
  const firma = await aBuffer(firmas[0] ?? null);
  if (firma) archivos.push({ tipo: "firma", buffer: firma });

  const invalido = validarArchivos(archivos);
  if (invalido) return NextResponse.json({ error: invalido }, { status: 400 });

  let detalle: ChequeoRecogida[] | null = null;
  let sinConteo = false;
  if (esClaveDiligencia(p.cot)) {
    if (form.get("detalle")) {
      return NextResponse.json({ error: "Una diligencia no lleva equipo: no hay nada que contar" }, { status: 400 });
    }
  } else if (p.fase === "recogida") {
    const leido = leerConteo(form.get("detalle"));
    if ("error" in leido) return NextResponse.json({ error: leido.error }, { status: 400 });
    const mapa = await equiposPorCotizacion([p.cot]);
    const enSitio = (mapa?.get(p.cot) ?? []).filter((e) => e.estado === "entregada" || e.estado === "confirmada");
    if (mapa && !form.get("detalle") && enSitio.length > 0) {
      sinConteo = true;
    } else if (mapa) {
      const armado = armarChequeo(mapa.get(p.cot) ?? [], leido.conteo);
      if ("error" in armado) return NextResponse.json({ error: armado.error }, { status: 400 });
      detalle = armado.chequeo.length ? armado.chequeo : null;
    }
  } else if (form.get("detalle")) {
    return NextResponse.json({ error: "El conteo de equipo solo aplica a la recogida" }, { status: 400 });
  }

  if (sinConteo && !texto(form.get("notas"), 2000)) {
    return NextResponse.json(
      { error: "No llegó el conteo del equipo: cuenta en la nota qué se recogió" },
      { status: 400 }
    );
  }

  const validado = validarRegistroFase(
    {
      resultado: sinConteo ? "novedad" : form.get("resultado"),
      persona: form.get("persona"),
      telefono: form.get("telefono"),
      notas: form.get("notas"),
      detalle: null,
      fotos: archivos.filter((a) => a.tipo === "foto").length,
      firma: !!firma,
    },
    detalle,
    p.fase
  );
  if ("error" in validado) return NextResponse.json({ error: validado.error }, { status: 400 });

  const actor: Actor = { id: `logistica:${auth.email}`, nombre: auth.nombre ?? auth.email };

  const firmaAt = firma ? horaDeFirma(form.get("firma_at")) : null;

  let evidencias: EvidenciaInput[];
  try {
    evidencias = (await subirEvidencias({ rutaId: p.id, cot: p.cot, fase: p.fase }, archivos)).map((e) =>
      e.tipo === "firma" ? { ...e, capturadaAt: firmaAt } : e
    );
  } catch (error) {
    console.error("/api/rutas/[id]/paradas/[cot]/[fase] subida:", error);
    return NextResponse.json({ error: "No se pudieron guardar las fotos. Intenta de nuevo." }, { status: 502 });
  }

  const respuesta = await conTransaccion(p.id, async (conn) => {
    await registrarFase(conn, p.id, p.cot, p.fase, { ...validado.data, evidencias }, actor);
  });
  if (!respuesta.ok) await borrarEvidencias(evidencias.map((e) => e.path));
  return respuesta;
}

export async function DELETE(request: Request, { params }: Params) {
  const auth = await autenticarPanel(request);
  if (esErrorPanel(auth)) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const p = await leerParams(params);
  if (!p) return NextResponse.json({ error: "Ruta, servicio o fase inválidos" }, { status: 400 });

  const body = await request.json().catch(() => ({}));
  const motivo = texto(body?.motivo, 500);
  if (!motivo) {
    return NextResponse.json({ error: "Cuenta por qué se deshace: queda en la bitácora" }, { status: 400 });
  }

  const actor: Actor = { id: `logistica:${auth.email}`, nombre: auth.nombre ?? auth.email };

  return conTransaccion(p.id, async (conn) => {
    await deshacerFase(conn, p.id, p.cot, p.fase, motivo, actor);
  });
}

async function conTransaccion(rutaId: number, cambio: (conn: any) => Promise<void>) {
  try {
    const pool = getDbPool();
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      try {
        await cambio(connection);
        await connection.commit();
      } catch (e) {
        await connection.rollback();
        const status = statusDeError(e);
        if (status) return NextResponse.json({ error: (e as Error).message }, { status });
        if (esChoqueDeConcurrencia(e)) return NextResponse.json({ error: MENSAJE_CHOQUE }, { status: 409 });
        throw e;
      }
      const ruta = await cargarRuta(connection, rutaId);
      return NextResponse.json({ success: true, ruta });
    } finally {
      connection.release();
    }
  } catch (error) {
    const err = error as Error;
    console.error("/api/rutas/[id]/paradas/[cot]/[fase] error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
