import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureCortesSchema } from "@/lib/migrations/cortes";
import { notifyControlPagosChange } from "@/../lib/notify-control-pagos";

export const runtime = 'nodejs';

async function ensureTable() {
  const pool = getDbPool();

  const [tables]: any = await pool.query(
    `SHOW TABLES LIKE 'payments_control'`
  );

  if (tables.length > 0) {
    const [cols]: any = await pool.query(
      `SHOW COLUMNS FROM payments_control LIKE 'sort_order'`
    );
    if (cols.length === 0) {
      await pool.query(
        `ALTER TABLE payments_control ADD COLUMN sort_order INT DEFAULT 0`
      );
    }
    const [delCols]: any = await pool.query(
      `SHOW COLUMNS FROM payments_control LIKE 'deleted_at'`
    );
    if (delCols.length === 0) {
      await pool.query(
        `ALTER TABLE payments_control ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL`
      );
    }
    await ensureCortesSchema();
    return;
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS payments_control (
      id INT AUTO_INCREMENT PRIMARY KEY,
      
      alegra_bill_id VARCHAR(50) NOT NULL UNIQUE,
      alegra_bill_number VARCHAR(50),
      alegra_payment_id VARCHAR(50),
      alegra_payment_number VARCHAR(50),
      
      cuenta_cobro_id INT NULL,
      group_id INT NULL,
      prestador_nombre VARCHAR(255),
      valor_total DECIMAL(15,2) DEFAULT 0,
      fecha_envio DATE,
      
      banco_destino VARCHAR(255),
      inscrito_como ENUM('PROVEEDOR', 'NOMINA') DEFAULT 'PROVEEDOR',
      retencion_descuento DECIMAL(15,2) DEFAULT 0,
      valor_devolver DECIMAL(15,2) DEFAULT 0,
      pasa_por_banco TINYINT(1) DEFAULT 0,
      sort_order INT DEFAULT 0,

      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      
      INDEX idx_alegra_bill (alegra_bill_id),
      INDEX idx_alegra_payment (alegra_payment_id),
      INDEX idx_cuenta_cobro (cuenta_cobro_id),
      INDEX idx_group_id (group_id)
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);

}

export async function GET(req: NextRequest) {
  try {
    await ensureTable();
    const pool = getDbPool();
    const { searchParams } = new URL(req.url);

    const start = searchParams.get('start');
    const end = searchParams.get('end');
    const pageParam = searchParams.get('page');
    const pageSizeParam = searchParams.get('pageSize');

    const page = Math.max(1, Number(pageParam) || 1);
    const pageSize = Math.max(1, Math.min(10000, Number(pageSizeParam) || 50));
    const offset = (page - 1) * pageSize;

    const conditions: string[] = ['pc.deleted_at IS NULL'];
    const params: any[] = [];

    if (start) {
      conditions.push('pc.created_at >= ?');
      params.push(`${start} 00:00:00`);
    }
    if (end) {
      conditions.push('pc.created_at <= ?');
      params.push(`${end} 23:59:59`);
    }

    const corteId = searchParams.get('corte_id');
    if (corteId === 'none') {
      conditions.push('pc.corte_id IS NULL');
    } else if (corteId) {
      conditions.push('pc.corte_id = ?');
      params.push(Number(corteId));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [[countResult]]: any = await pool.query(
      `SELECT COUNT(*) as total FROM payments_control pc ${whereClause}`,
      params
    );
    const total = countResult?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    const [rows]: any = await pool.query(
      `SELECT pc.*, cor.name AS corte_name FROM payments_control pc
      LEFT JOIN cortes cor ON cor.id = pc.corte_id
      ${whereClause}
      ORDER BY pc.sort_order ASC, pc.created_at DESC
      LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    const processedRows = rows.map((row: any) => {
      const valorCdc = parseFloat(row.valor_total) || 0;
      const retencion = parseFloat(row.retencion_descuento) || 0;
      const devolver = parseFloat(row.valor_devolver) || 0;
      const valorAPagar = valorCdc - retencion + devolver;

      const formatDateStr = (d: any): string | null => {
        if (!d) return null;
        if (d instanceof Date) {
          return d.toISOString().split('T')[0];
        }
        if (typeof d === 'string') {
          if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
          const parsed = new Date(d);
          if (!isNaN(parsed.getTime())) {
            return parsed.toISOString().split('T')[0];
          }
        }
        return null;
      };

      const fechaServicio = formatDateStr(row.fecha_envio) || formatDateStr(row.created_at);

      return {
        alegra_bill_id: row.alegra_bill_id || '',
        alegra_payment_id: row.alegra_payment_id || '',
        control_id: row.id,
        cuenta_cobro_id: row.cuenta_cobro_id,

        documento_soporte: row.alegra_bill_number || '—',
        documento_pago: row.alegra_payment_number || '—',
        prestador_servicio: row.prestador_nombre || '—',
        fecha_servicio: fechaServicio,
        unidad: row.unidad || '',
        valor_cdc: valorCdc,

        entidad_bancaria: row.entidad_bancaria || '',
        tipo_cuenta: row.tipo_cuenta || '',
        numero_cuenta: row.numero_cuenta || '',

        banco_destino: row.banco_destino || '',
        inscrito_como: row.inscrito_como || '',
        retencion_descuento: retencion,
        valor_devolver: devolver,
        valor_a_pagar: valorAPagar,
        pasa_por_banco: row.pasa_por_banco === 1,

        status: 'paid',
        aprobado: true,
        pagado: true,

        observaciones: row.observaciones || '',
        observacionescontabilidad: row.observacionescontabilidad || '',
        identificacion: row.identificacion || '',
        group_id: row.group_id ?? null,
        estado: row.estado || '',
        sort_order: row.sort_order ?? 0,
        corte_id: row.corte_id ?? null,
        corte_name: row.corte_name || null,

        created_at: row.created_at,
        updated_at: row.updated_at
      };
    });

    return NextResponse.json({
      success: true,
      data: processedRows,
      page,
      pageSize,
      total,
      totalPages
    });

  } catch (e: any) {
    console.error('Error en GET /api/control-pagos:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureTable();
    const pool = getDbPool();
    const body = await req.json();

    const {
      alegra_bill_id,
      alegra_bill_number,
      alegra_payment_id,
      alegra_payment_number,
      cuenta_cobro_id = null,
      group_id = null,
      banco_destino = '',
      inscrito_como = '',
      retencion_descuento = 0,
      valor_devolver = 0,
      pasa_por_banco = 0,
      prestador_nombre = '',
      valor_total = 0,
      fecha_envio = null,
      unidad = '',
      entidad_bancaria = '',
      tipo_cuenta = '',
      numero_cuenta = '',
      observaciones = '',
      observacionescontabilidad = '',
      estado = '',
      corte_id = null
    } = body;

    if (!alegra_bill_id) {
      return NextResponse.json(
        { error: "alegra_bill_id es requerido" },
        { status: 400 }
      );
    }

    const [result]: any = await pool.query(
      `INSERT INTO payments_control (
        alegra_bill_id,
        alegra_bill_number,
        alegra_payment_id,
        alegra_payment_number,
        cuenta_cobro_id,
        group_id,
        banco_destino,
        inscrito_como,
        retencion_descuento,
        valor_devolver,
        pasa_por_banco,
        prestador_nombre,
        valor_total,
        fecha_envio,
        unidad,
        entidad_bancaria,
        tipo_cuenta,
        numero_cuenta,
        observaciones,
        observacionescontabilidad,
        estado,
        corte_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        alegra_bill_number = VALUES(alegra_bill_number),
        alegra_payment_id = VALUES(alegra_payment_id),
        alegra_payment_number = VALUES(alegra_payment_number),
        cuenta_cobro_id = VALUES(cuenta_cobro_id),
        group_id = VALUES(group_id),
        banco_destino = VALUES(banco_destino),
        inscrito_como = VALUES(inscrito_como),
        retencion_descuento = VALUES(retencion_descuento),
        valor_devolver = VALUES(valor_devolver),
        pasa_por_banco = VALUES(pasa_por_banco),
        prestador_nombre = VALUES(prestador_nombre),
        valor_total = VALUES(valor_total),
        fecha_envio = VALUES(fecha_envio),
        unidad = VALUES(unidad),
        entidad_bancaria = VALUES(entidad_bancaria),
        tipo_cuenta = VALUES(tipo_cuenta),
        numero_cuenta = VALUES(numero_cuenta),
        observaciones = VALUES(observaciones),
        observacionescontabilidad = VALUES(observacionescontabilidad),
        estado = VALUES(estado),
        corte_id = VALUES(corte_id)`,
      [
        alegra_bill_id,
        alegra_bill_number,
        alegra_payment_id,
        alegra_payment_number,
        cuenta_cobro_id,
        group_id,
        banco_destino,
        inscrito_como || null,
        retencion_descuento,
        valor_devolver,
        pasa_por_banco ? 1 : 0,
        prestador_nombre,
        valor_total,
        fecha_envio,
        unidad,
        entidad_bancaria,
        tipo_cuenta,
        numero_cuenta,
        observaciones,
        observacionescontabilidad,
        estado,
        corte_id
      ]
    );

    notifyControlPagosChange();

    return NextResponse.json({
      success: true,
      id: result.insertId
    });

  } catch (e: any) {
    console.error('Error en POST /api/control-pagos:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
