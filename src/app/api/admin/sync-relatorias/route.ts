import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function POST(_req: NextRequest) {
  try {
    const pool = getDbPool();

    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS relatorias_actas (
        cot_id VARCHAR(32) NOT NULL,
        nombre VARCHAR(255) NULL,
        service_type VARCHAR(32) NOT NULL DEFAULT 'servicio',
        start_dt DATETIME NULL,
        second_start_dt DATETIME NULL,
        -- Campos propios que usas en la UI (sin fecha_asamblea; usamos start_dt)
        fecha_manda_hacer DATETIME NULL,
        duracion_audio VARCHAR(32) NULL,
        prestador VARCHAR(128) NULL,
        fecha_entrega_estimada DATETIME NULL,
        fecha_entrega_prestador DATETIME NULL,
        estado VARCHAR(64) NULL,
        fecha_subida_drive DATETIME NULL,
        -- Otros
        tags TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (cot_id),
        KEY idx_start_dt (start_dt),
        KEY idx_service_type (service_type),
        KEY idx_estado (estado),
        KEY idx_prestador (prestador)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `;

    await pool.query(createTableSQL);

    const upsertSQL = `
      INSERT INTO relatorias_actas (
        cot_id, nombre, service_type, start_dt, second_start_dt,
        fecha_manda_hacer, duracion_audio, prestador,
        fecha_entrega_estimada, fecha_entrega_prestador, estado,
        fecha_subida_drive, tags
      )
      SELECT
        s.c_id_cot AS cot_id,
        cli.c_nombre_ph_empresa AS nombre,
        svc.c_eleccion_servicio AS service_type,
        -- start_dt normalizado
        COALESCE(
          STR_TO_DATE(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_primera_convocatoria,'a. m.','AM'),'p. m.','PM'),'a. m','AM'),'p. m','PM')), '%d-%m-%Y %h:%i %p'),
          STR_TO_DATE(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_primera_convocatoria,'a. m.','AM'),'p. m.','PM'),'a. m','AM'),'p. m','PM')), '%d/%m/%Y %h:%i %p'),
          STR_TO_DATE(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_primera_convocatoria,'a. m.','AM'),'p. m.','PM'),'a. m','AM'),'p. m','PM')), '%d-%m-%Y %H:%i'),
          STR_TO_DATE(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_primera_convocatoria,'a. m.','AM'),'p. m','PM'),'a. m','AM'),'p. m','PM')), '%d/%m/%Y %H:%i'),
          STR_TO_DATE(SUBSTRING(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_primera_convocatoria,'a. m.','AM'),'p. m','PM'),'a. m','AM'),'p. m','PM')),1,10),'%d-%m-%Y')
        ) AS start_dt,
        -- second_start_dt
        COALESCE(
          STR_TO_DATE(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_segunda_convocatoria,'a. m.','AM'),'p. m.','PM'),'a. m','AM'),'p. m','PM')), '%d-%m-%Y %h:%i %p'),
          STR_TO_DATE(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_segunda_convocatoria,'a. m.','AM'),'p. m.','PM'),'a. m','AM'),'p. m','PM')), '%d/%m/%Y %h:%i %p'),
          STR_TO_DATE(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_segunda_convocatoria,'a. m.','AM'),'p. m.','PM'),'a. m','AM'),'p. m','PM')), '%d-%m-%Y %H:%i'),
          STR_TO_DATE(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_segunda_convocatoria,'a. m.','AM'),'p. m.','PM'),'a. m','AM'),'p. m','PM')), '%d/%m/%Y %H:%i'),
          STR_TO_DATE(SUBSTRING(UPPER(REPLACE(REPLACE(REPLACE(REPLACE(svc.c_fecha_segunda_convocatoria,'a. m.','AM'),'p. m','PM'),'a. m','AM'),'p. m','PM')),1,10),'%d-%m-%Y')
        ) AS second_start_dt,
        -- Campos propios (los dejamos NULL por ahora; si luego hay origen, se mapea aquí)
        NULL AS fecha_manda_hacer,
        NULL AS duracion_audio,
        -- Prestadores (operarios) de ACTA agregados desde app_fd_temporal
        SUBSTRING(t.prestadores_acta, 1, 128) AS prestador,
        NULL AS fecha_entrega_estimada,
        NULL AS fecha_entrega_prestador,
        'PENDIENTE' AS estado,
        NULL AS fecha_subida_drive,
        svc.c_service_tags AS tags
      FROM app_fd_sol_cot s
      JOIN app_fd_sol_cot_service svc ON s.c_id_cot = svc.id
      JOIN app_fd_sol_cot_client  cli ON s.c_id_cot = cli.id
      LEFT JOIN app_fd_create_svt_room r ON s.c_id_cot = r.c_cot_number
      -- Subconsulta de operarios de Acta por cotización (COT-XXXXX)
      LEFT JOIN (
        SELECT 
          UPPER(REPLACE(c_cot_number, ' ', '')) AS cot_key,
          GROUP_CONCAT(c_c_full_name ORDER BY dateCreated SEPARATOR ', ') AS prestadores_acta
        FROM app_fd_temporal
        WHERE UPPER(c_funcion) LIKE '%ACTA%'
        GROUP BY UPPER(REPLACE(c_cot_number, ' ', ''))
      ) t 
        ON t.cot_key = UPPER(REPLACE(CASE 
            WHEN UPPER(s.c_id_cot) LIKE 'COT-%' THEN s.c_id_cot 
            ELSE CONCAT('COT-', s.c_id_cot) 
          END, ' ', ''))
      WHERE s.c_cot_status = 'approved'
        AND svc.c_eleccion_servicio = 'servicio'
        AND (svc.c_service_tags LIKE '%relatoria_acta%')
      ON DUPLICATE KEY UPDATE
        nombre = VALUES(nombre),
        service_type = VALUES(service_type),
        start_dt = VALUES(start_dt),
        second_start_dt = VALUES(second_start_dt),
        prestador = VALUES(prestador),
        tags = VALUES(tags),
        updated_at = CURRENT_TIMESTAMP;
    `;

    const [result]: any = await pool.query(upsertSQL);

    return NextResponse.json({ ok: true, affectedRows: result?.affectedRows ?? 0 });
  } catch (err: any) {
    console.error('/api/admin/sync-relatorias error:', err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
