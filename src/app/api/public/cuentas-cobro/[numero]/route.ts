import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { toNum, totalConHorasExtras } from "@/lib/cuentas-cobro-total";
import { matchNumeroSql, parsearNumero } from "@/lib/cuenta-cobro-numero";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function responder(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { ...CORS, "Cache-Control": "no-store" },
  });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: Request, context: { params: Promise<{ numero: string }> }) {
  try {
    const url = new URL(req.url);
    const { numero } = await context.params;
    const parsed = parsearNumero(numero);
    if (!parsed) {
      return responder(
        { ok: false, error: "Número inválido. Formatos aceptados: CC-2931, cc2931 o 2931." },
        400
      );
    }

    const pool = getDbPool();

    const [cuentas]: any = await pool.query(
      `SELECT id, c_total, c_extra_hour_value, dateCreated
         FROM app_fd_cuenta_cobro
        WHERE ${matchNumeroSql()}
        LIMIT 1`,
      [parsed.id, parsed.n]
    );
    const cuenta = Array.isArray(cuentas) && cuentas.length ? cuentas[0] : null;
    if (!cuenta) {
      return responder({ ok: false, error: `No existe la cuenta de cobro ${parsed.id}` }, 404);
    }

    const [servicios]: any = await pool.query(
      `SELECT c_fecha, c_funcion, c_service_value, c_descripcion_servicio, c_extra_hours
         FROM app_fd_con_cuentas_cobro
        WHERE c_fk = ?
        ORDER BY dateCreated ASC, id ASC`,
      [cuenta.id]
    );
    const filas: any[] = Array.isArray(servicios) ? servicios : [];

    const horasExtras = filas.reduce((s, r) => s + toNum(r.c_extra_hours), 0);
    const valorHoraExtra = toNum(cuenta.c_extra_hour_value);
    const totalHorasExtras = horasExtras * valorHoraExtra;

    const base = toNum(cuenta.c_total);
    const baseServicios = filas.reduce(
      (s, r) => s + toNum(r.c_service_value) + toNum(r.c_descripcion_servicio),
      0
    );
    const total = totalConHorasExtras(cuenta, horasExtras);

    const detalle = url.searchParams.get("detalle") === "1";

    return responder({
      ok: true,
      numero: cuenta.id,
      fecha: cuenta.dateCreated,
      moneda: "COP",
      servicios: filas.length,
      calculo: {
        base,
        base_servicios: baseServicios,
        cuadra: Math.abs(base - baseServicios) < 0.01,
        horas_extras: horasExtras,
        valor_hora_extra: valorHoraExtra,
        total_horas_extras: totalHorasExtras,
        total,
      },
      formula: "total = c_total + (suma de c_extra_hours x c_extra_hour_value)",
      ...(detalle
        ? {
            detalle: filas.map((r) => ({
              fecha: r.c_fecha,
              funcion: r.c_funcion,
              valor: toNum(r.c_service_value),
              otros: toNum(r.c_descripcion_servicio),
              horas_extras: toNum(r.c_extra_hours),
            })),
          }
        : {}),
      consultado_en: new Date().toISOString(),
    });
  } catch (e: any) {
    console.error("[api/public/cuentas-cobro]", e);
    return responder({ ok: false, error: "Error consultando la cuenta de cobro" }, 500);
  }
}
