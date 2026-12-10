import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../lib/notify-programacion-pagos";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      sectionId,
      banco = "",
      identificacion = "",
      entidad_bancaria = "",
      tipo_cuenta = "",
      numero_cuenta = "",
      fechaPago = "",
      proveedor = "",
      observaciones = "",
      bancoDestino = "",
      valorFactura = null,
      subirDrive = "",
      docContable = "",
      retencion = null,
      valorFinal = null,
      valorPagado = null,
      aprobado = "PENDIENTE",
      aprobadoColor = null,
      aprobadoComentario = "",
    } = body as any;

    const section = sectionId ? Number(sectionId) : null;

    const pool = getDbPool();
    const [result]: any = await pool.query(
      `INSERT INTO payments (
        section_id, banco, identificacion, entidad_bancaria, tipo_cuenta, numero_cuenta,
        fecha_pago, proveedor, observaciones, banco_destino,
        valor_factura, subir_drive, doc_contable, retencion, valor_final, valor_pagado, aprobado,
        aprobado_color, aprobado_comentario
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        section,
        banco,
        identificacion,
        entidad_bancaria,
        tipo_cuenta,
        numero_cuenta,
        fechaPago,
        proveedor,
        observaciones,
        bancoDestino,
        valorFactura,
        subirDrive,
        docContable,
        retencion,
        valorFinal,
        valorPagado,
        aprobado,
        aprobadoColor,
        aprobadoComentario,
      ]
    );

    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ id: result.insertId });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
