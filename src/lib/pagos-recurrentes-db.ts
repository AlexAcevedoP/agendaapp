import type { Pool, RowDataPacket } from "mysql2/promise";
import { diaColombia } from "@/lib/hora-colombia";
import {
  type Frecuencia,
  type PagoRecurrente,
  fechaDeSeccion,
  ocurrenciasEntre,
  periodoDeSeccion,
} from "@/lib/pagos-recurrentes";

let esquemaListo: Promise<void> | null = null;

/** Crea la tabla de plantillas y las columnas que enlazan cada pago generado con su plantilla. */
export function asegurarEsquemaRecurrentes(pool: Pool): Promise<void> {
  if (!esquemaListo) {
    esquemaListo = (async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS payment_recurrences (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        proveedor VARCHAR(255) NOT NULL DEFAULT '',
        banco VARCHAR(100) NOT NULL DEFAULT '',
        identificacion VARCHAR(100) NOT NULL DEFAULT '',
        entidad_bancaria VARCHAR(100) NOT NULL DEFAULT '',
        tipo_cuenta VARCHAR(50) NOT NULL DEFAULT '',
        numero_cuenta VARCHAR(100) NOT NULL DEFAULT '',
        banco_destino VARCHAR(100) NOT NULL DEFAULT '',
        observaciones VARCHAR(500) NOT NULL DEFAULT '',
        valor_factura DECIMAL(15,2) NULL,
        retencion DECIMAL(15,2) NULL,
        frecuencia VARCHAR(20) NOT NULL DEFAULT 'mensual',
        dia TINYINT UNSIGNED NOT NULL DEFAULT 1,
        dia2 TINYINT UNSIGNED NULL,
        fecha_inicio DATE NOT NULL,
        fecha_fin DATE NULL,
        activo TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        deleted_at DATETIME NULL DEFAULT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await pool.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS recurrence_id BIGINT UNSIGNED NULL DEFAULT NULL`);
      await pool.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS recurrence_fecha DATE NULL DEFAULT NULL`);
      // Evita que la misma ocurrencia se cree dos veces, aunque dos personas generen a la vez.
      await pool.query(
        `ALTER TABLE payments ADD UNIQUE INDEX IF NOT EXISTS uq_payments_recurrence (recurrence_id, recurrence_fecha)`
      );
    })().catch((e) => {
      esquemaListo = null;
      throw e;
    });
  }
  return esquemaListo;
}

const COLUMNAS = `id, proveedor, banco, identificacion, entidad_bancaria, tipo_cuenta, numero_cuenta,
  banco_destino AS bancoDestino, observaciones, valor_factura AS valorFactura, retencion,
  frecuencia, dia, dia2, DATE_FORMAT(fecha_inicio, '%Y-%m-%d') AS fechaInicio,
  DATE_FORMAT(fecha_fin, '%Y-%m-%d') AS fechaFin, activo`;

function aPagoRecurrente(f: RowDataPacket): PagoRecurrente {
  return {
    id: Number(f.id),
    proveedor: f.proveedor ?? "",
    banco: f.banco ?? "",
    identificacion: f.identificacion ?? "",
    entidad_bancaria: f.entidad_bancaria ?? "",
    tipo_cuenta: f.tipo_cuenta ?? "",
    numero_cuenta: f.numero_cuenta ?? "",
    bancoDestino: f.bancoDestino ?? "",
    observaciones: f.observaciones ?? "",
    valorFactura: Number(f.valorFactura) || 0,
    retencion: Number(f.retencion) || 0,
    frecuencia: f.frecuencia as Frecuencia,
    dia: Number(f.dia),
    dia2: f.dia2 == null ? null : Number(f.dia2),
    fechaInicio: f.fechaInicio,
    fechaFin: f.fechaFin || null,
    activo: !!Number(f.activo),
  };
}

export async function listarRecurrentes(pool: Pool): Promise<PagoRecurrente[]> {
  await asegurarEsquemaRecurrentes(pool);
  const [filas] = await pool.query<RowDataPacket[]>(
    `SELECT ${COLUMNAS} FROM payment_recurrences WHERE deleted_at IS NULL ORDER BY activo DESC, proveedor ASC, id ASC`
  );
  return filas.map(aPagoRecurrente);
}

export function hoyColombia(): string {
  return diaColombia(new Date());
}

/**
 * Agrega a la sección los pagos recurrentes que vencen en su periodo
 * (desde la sección anterior, exclusiva, hasta la fecha de la sección, inclusiva).
 * Las ocurrencias ya generadas antes (aunque se hayan enviado a la papelera) no se repiten.
 */
export async function generarRecurrentesEnSeccion(
  pool: Pool,
  sectionId: number
): Promise<{ creados: number; fechaSeccion: string | null }> {
  await asegurarEsquemaRecurrentes(pool);

  const [secciones] = await pool.query<RowDataPacket[]>(`SELECT id, date_label FROM payment_sections`);
  const seccion = secciones.find((s) => Number(s.id) === sectionId);
  if (!seccion) throw new Error("Sección no encontrada");
  const fechaSeccion = fechaDeSeccion(seccion.date_label);
  if (!fechaSeccion) return { creados: 0, fechaSeccion: null };

  const otras = secciones.filter((s) => Number(s.id) !== sectionId).map((s) => fechaDeSeccion(s.date_label));
  const { desde, hasta } = periodoDeSeccion(fechaSeccion, otras);

  const plantillas = (await listarRecurrentes(pool)).filter((p) => p.activo);
  let creados = 0;
  for (const p of plantillas) {
    for (const fecha of ocurrenciasEntre(p, desde, hasta)) {
      const valorFinal = (p.valorFactura || 0) - (p.retencion || 0);
      try {
        await pool.query(
          `INSERT INTO payments (
            section_id, banco, identificacion, entidad_bancaria, tipo_cuenta, numero_cuenta,
            fecha_pago, proveedor, observaciones, banco_destino,
            valor_factura, subir_drive, doc_contable, retencion, valor_final, aprobado, aprobado_comentario,
            recurrence_id, recurrence_fecha
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            sectionId, p.banco, p.identificacion, p.entidad_bancaria, p.tipo_cuenta, p.numero_cuenta,
            fecha, p.proveedor, p.observaciones, p.bancoDestino,
            p.valorFactura || 0, "", "", p.retencion || 0, valorFinal, "PENDIENTE", "",
            p.id, fecha,
          ]
        );
        creados += 1;
      } catch (e: any) {
        if (e?.code !== "ER_DUP_ENTRY") throw e;
      }
    }
  }
  return { creados, fechaSeccion };
}
