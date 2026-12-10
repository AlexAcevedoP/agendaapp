import { normalizarRegla } from "@/lib/pagos-recurrentes";

const texto = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

function decimal(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const limpio = String(v ?? "").replace(/[^0-9.\-]/g, "");
  const n = Number(limpio);
  return limpio && Number.isFinite(n) ? n : 0;
}

/** Convierte el cuerpo del formulario en los valores de la fila de payment_recurrences. */
export function camposPlantilla(body: any): { valores: Record<string, unknown> } | { error: string } {
  const proveedor = texto(body?.proveedor, 255);
  if (!proveedor) return { error: "El proveedor es obligatorio" };
  const r = normalizarRegla(body);
  if ("error" in r) return r;
  return {
    valores: {
      proveedor,
      banco: texto(body?.banco, 100),
      identificacion: texto(body?.identificacion, 100),
      entidad_bancaria: texto(body?.entidad_bancaria, 100),
      tipo_cuenta: texto(body?.tipo_cuenta, 50),
      numero_cuenta: texto(body?.numero_cuenta, 100),
      banco_destino: texto(body?.bancoDestino, 100),
      observaciones: texto(body?.observaciones, 500),
      valor_factura: decimal(body?.valorFactura),
      retencion: decimal(body?.retencion),
      frecuencia: r.regla.frecuencia,
      dia: r.regla.dia,
      dia2: r.regla.dia2 ?? null,
      fecha_inicio: r.regla.fechaInicio,
      fecha_fin: r.regla.fechaFin ?? null,
      activo: body?.activo === false ? 0 : 1,
    },
  };
}
