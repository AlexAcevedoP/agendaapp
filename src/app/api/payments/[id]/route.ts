import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { notifyProgPagosChange } from "../../../../../lib/notify-programacion-pagos";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });

    const body = await req.json();
    const {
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
      aprobado = "OK",
      aprobadoColor = null,
      aprobadoComentario = "",
      groupId = null,
    } = body as any;

    const toDecimal = (v: any) => {
      if (v === null || v === undefined) return null;
      if (typeof v === 'string') {
        const trimmed = v.trim();
        if (trimmed === '') return null;
        const digits = trimmed.replace(/[^0-9.\-]/g, '');
        if (digits === '') return null;
        const num = Number(digits);
        return Number.isFinite(num) ? num : null;
      }
      if (typeof v === 'number') return Number.isFinite(v) ? v : null;
      return null;
    };

    const valorFacturaDec = toDecimal(valorFactura);
    const retencionDec = toDecimal(retencion);
    const valorFinalDec = toDecimal(valorFinal);
    const valorPagadoDec = toDecimal(valorPagado);

    const pool = getDbPool();
    await pool.query(
      `UPDATE payments SET
        banco = ?, identificacion = ?, entidad_bancaria = ?, tipo_cuenta = ?, numero_cuenta = ?,
        fecha_pago = ?, proveedor = ?, observaciones = ?, banco_destino = ?,
        valor_factura = ?, subir_drive = ?, doc_contable = ?, retencion = ?, valor_final = ?, valor_pagado = ?,
        aprobado = ?, aprobado_color = ?, aprobado_comentario = ?, group_id = ?
      WHERE id = ?`,
      [
        banco,
        identificacion,
        entidad_bancaria,
        tipo_cuenta,
        numero_cuenta,
        fechaPago,
        proveedor,
        observaciones,
        bancoDestino,
        valorFacturaDec,
        subirDrive,
        docContable,
        retencionDec,
        valorFinalDec,
        valorPagadoDec,
        aprobado,
        aprobadoColor,
        aprobadoComentario,
        groupId,
        id,
      ]
    );

    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ id });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });

    const body = await req.json();

    const fieldMap: Record<string, string> = {
      banco: "banco",
      identificacion: "identificacion",
      entidad_bancaria: "entidad_bancaria",
      tipo_cuenta: "tipo_cuenta",
      numero_cuenta: "numero_cuenta",
      fechaPago: "fecha_pago",
      proveedor: "proveedor",
      observaciones: "observaciones",
      bancoDestino: "banco_destino",
      valorFactura: "valor_factura",
      subirDrive: "subir_drive",
      docContable: "doc_contable",
      retencion: "retencion",
      valorFinal: "valor_final",
      valorPagado: "valor_pagado",
      aprobado: "aprobado",
      aprobadoColor: "aprobado_color",
      aprobadoComentario: "aprobado_comentario",
      groupId: "group_id",
      sortOrder: "sort_order",
      sectionId: "section_id",
      estado: "estado",
    };

    const toDecimal = (v: any) => {
      if (v === null || v === undefined) return null;
      if (typeof v === "string") {
        const trimmed = v.trim();
        if (trimmed === "") return null;
        const digits = trimmed.replace(/[^0-9.\-]/g, "");
        if (digits === "") return null;
        const num = Number(digits);
        return Number.isFinite(num) ? num : null;
      }
      if (typeof v === "number") return Number.isFinite(v) ? v : null;
      return null;
    };

    const decimalFields = new Set(["valorFactura", "retencion", "valorFinal", "valorPagado"]);

    const sets: string[] = [];
    const params: any[] = [];

    for (const [jsKey, dbCol] of Object.entries(fieldMap)) {
      if (jsKey in body) {
        sets.push(`${dbCol} = ?`);
        params.push(decimalFields.has(jsKey) ? toDecimal(body[jsKey]) : body[jsKey]);
      }
    }

    if (sets.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    const pool = getDbPool();
    params.push(id);
    await pool.query(`UPDATE payments SET ${sets.join(", ")} WHERE id = ?`, params);

    notifyProgPagosChange().catch(() => {});
    return NextResponse.json({ id });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: idParam } = await ctx.params;
    const id = Number(idParam);
    if (!id) return NextResponse.json({ error: "id inválido" }, { status: 400 });

    const pool = getDbPool();
    await pool.query(`UPDATE payments SET deleted_at = UTC_TIMESTAMP() WHERE id = ?`, [id]);
    notifyProgPagosChange().catch(() => {});
    const deletedAt = new Date().toISOString();
    return NextResponse.json({ ok: true, deletedAt });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
