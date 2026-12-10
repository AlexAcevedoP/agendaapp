import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { refreshPrestadorForCot } from "@/lib/relatorias-prestador";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const cot = (searchParams.get('cot') || searchParams.get('id') || searchParams.get('cotizacion') || '').trim();
    if (!cot) return NextResponse.json({ ok: true, data: [] });

    const id = cot.toUpperCase().startsWith('COT-') ? cot.toUpperCase() : `COT-${cot.toUpperCase()}`;
    const pool = getDbPool();
    const [rows] = await pool.query(
      `SELECT 
         t.id,
         t.dateCreated,
         t.dateModified,
         t.c_c_full_name,
         t.c_confirm,
         t.c_id_alegra,
         t.c_funcion,
         t.c_hora,
         t.c_fecha,
         t.c_bgcolor,
         t.c_cot_number,
         t.c_clave_externa,
         COALESCE(ac.c_nit) AS c_documento,
         h.c_moto,
         h.c_coronita,
         h.c_casa,
         h.c_persona,
         h.c_persona_nueva,
         h.c_bolso,
         h.c_grabacion
       FROM app_fd_temporal t
       LEFT JOIN app_fd_alegra_contacts ac ON t.c_id_alegra = ac.c_id_alegra AND ac.is_deleted = 0
       LEFT JOIN app_fd_0_2_1_habilidades h ON t.c_id_alegra = h.id
       WHERE UPPER(t.c_cot_number) = ?
       ORDER BY t.dateCreated ASC`,
      [id]
    );
    return NextResponse.json({ ok: true, data: rows });
  } catch (err: any) {
    console.error('/api/candelario/operarios GET error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cotRaw: string = String(body?.cot || '').trim();
    const nombre: string = String(body?.nombre || '').trim();
    const funcion: string = String(body?.funcion || '').trim();
    const hora: string = String(body?.hora || '').trim();
    const fecha: string = String(body?.fecha || '').trim();
    const colorRaw: string = String(body?.color || 'bg-white').trim();
    let alegraId: string | null = body?.alegraId ? String(body.alegraId).trim() : (body?.c_id_alegra ? String(body.c_id_alegra).trim() : null);

    if (!cotRaw) return NextResponse.json({ ok: false, message: 'cot requerido' }, { status: 400 });
    if (!nombre) return NextResponse.json({ ok: false, message: 'nombre requerido' }, { status: 400 });
    if (!funcion) return NextResponse.json({ ok: false, message: 'funcion requerida' }, { status: 400 });

    const idCot = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;

    const whitelist = new Set([
      'bg-white',
      'bg-green-200',
      'bg-blue-200',
      'bg-yellow-200',
      'bg-red-200',
    ]);
    const color = whitelist.has(colorRaw) ? colorRaw : 'bg-white';

    const pool = getDbPool();

    try {
      const [tblRows]: any = await pool.query(`SHOW TABLES LIKE 'app_fd_personal_requerido'`);
      if (!Array.isArray(tblRows) || tblRows.length === 0) {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS app_fd_personal_requerido (
            id CHAR(36) NOT NULL PRIMARY KEY,
            dateCreated TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            dateModified TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
            c_cot_number VARCHAR(64) NULL,
            c_full_name VARCHAR(255) NULL,
            c_funcion VARCHAR(64) NULL,
            c_page1_key CHAR(36) NULL,
            c_page2_key CHAR(36) NULL,
            c_page3_key CHAR(36) NULL,
            c_page4_key CHAR(36) NULL,
            c_page5_key CHAR(36) NULL,
            c_page6_key CHAR(36) NULL,
            c_page7_key CHAR(36) NULL,
            c_page8_key CHAR(36) NULL
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `);
      }
    } catch (e) {
      console.warn('ensure app_fd_personal_requerido warning:', e);
    }

    const mapFuncionToPageKeyColumn = (fRaw: string): string | null => {
      const f = String(fRaw || '').trim().toLowerCase();
      if (!f) return null;
      if (f === 'registro') return 'c_page3_key';
      if (f === 'virtual') return 'c_page4_key';
      if (f === 'conexion' || f === 'conexión' || f === 'soporte') return 'c_page5_key';
      if (f === 'actas' || f === 'acta') return 'c_page6_key';
      if (f === 'conductor') return 'c_page7_key';
      if (f === 'sonido') return 'c_page2_key';
      return 'c_page1_key';
    };
    const pageKeyColumn = mapFuncionToPageKeyColumn(funcion);

    try {
      const [existsRows]: any = await pool.query(
        `SELECT id, c_page1_key, c_page2_key, c_page3_key, c_page4_key, c_page5_key, c_page6_key, c_page7_key, c_page8_key
           FROM app_fd_personal_requerido
          WHERE UPPER(c_cot_number)=?
          ORDER BY dateModified DESC, dateCreated DESC
          LIMIT 1`,
        [idCot]
      );
      if (!Array.isArray(existsRows) || existsRows.length === 0) {
        const [ins]: any = await pool.query(
          `INSERT INTO app_fd_personal_requerido (
             id, dateCreated, c_cot_number,
             c_page1_key, c_page2_key, c_page3_key, c_page4_key, c_page5_key, c_page6_key, c_page7_key, c_page8_key
           ) VALUES (
             UUID(), NOW(), ?, UUID(), UUID(), UUID(), UUID(), UUID(), UUID(), UUID(), UUID()
           )`,
          [idCot]
        );
      } else if (pageKeyColumn) {
        const row = existsRows[0] || {};
        if (!row[pageKeyColumn]) {
          await pool.query(
            `UPDATE app_fd_personal_requerido SET ${pageKeyColumn} = UUID(), dateModified = CURRENT_TIMESTAMP
               WHERE id = ?`,
            [row.id]
          );
        }
      }
    } catch (e) {
      console.warn('ensure base row in app_fd_personal_requerido warning:', e);
    }

    let claveExterna: string | null = null;
    if (pageKeyColumn) {
      try {
        const [prRows]: any = await pool.query(
          `SELECT ${pageKeyColumn} AS page_key
             FROM app_fd_personal_requerido
            WHERE UPPER(c_cot_number)=?
              AND ${pageKeyColumn} IS NOT NULL AND ${pageKeyColumn}<>''
            ORDER BY dateModified DESC, dateCreated DESC
            LIMIT 1`,
          [idCot]
        );
        claveExterna = prRows?.[0]?.page_key ?? null;
      } catch (e) {
        console.warn('fetch page key from app_fd_personal_requerido warning:', e);
      }
      if (!claveExterna) {
        try {
          const [keyRows]: any = await pool.query(
            `SELECT ${pageKeyColumn} AS page_key
               FROM app_fd_temporal
              WHERE UPPER(c_cot_number)=? AND ${pageKeyColumn} IS NOT NULL AND ${pageKeyColumn}<>''
              ORDER BY dateCreated DESC
              LIMIT 1`,
            [idCot]
          );
          claveExterna = keyRows?.[0]?.page_key ?? null;
        } catch (e2) {
          console.warn('fetch page key from app_fd_temporal warning:', e2);
        }
      }
    }

    if (!alegraId) {
      try {
        const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toUpperCase();
        const nameNorm = norm(nombre);
        const [arows]: any = await pool.query(
          `SELECT c_id_alegra
             FROM app_fd_alegra_contacts
            WHERE is_deleted = 0
              AND (
                    UPPER(TRIM(c_full_name)) = ?
                 OR  UPPER(REPLACE(TRIM(c_full_name),'  ',' ')) = ?
              )
            ORDER BY (c_prestador_servicios = 'si') DESC, dateModified DESC, dateCreated DESC
            LIMIT 1`,
          [nameNorm, nameNorm]
        );
        const found = arows?.[0]?.c_id_alegra ?? null;
        alegraId = found ? String(found) : null;
      } catch (e) {
        console.warn('alegra lookup by full_name warning:', e);
      }
    }

    const [dupRows]: any = await pool.query(
      `SELECT id FROM app_fd_temporal 
       WHERE UPPER(c_cot_number)=? AND UPPER(c_c_full_name)=? AND UPPER(c_funcion)=? 
       LIMIT 1`,
      [idCot, nombre.toUpperCase(), funcion.toUpperCase()]
    );
    if (Array.isArray(dupRows) && dupRows.length > 0) {
      return NextResponse.json({ ok: false, message: 'Operario ya asignado con esa función a esta cotización', id: dupRows[0]?.id }, { status: 409 });
    }

    const sql = `INSERT INTO app_fd_temporal
      (id, dateCreated, c_c_full_name, c_funcion, c_hora, c_fecha, c_bgcolor, c_cot_number, c_c_registro_asistencia, c_confirm, c_clave_externa, c_id_alegra)
      VALUES (UUID(), NOW(), ?, ?, ?, ?, ?, ?, 'si', 'no', ?, ?)`;
    const params = [nombre, funcion, hora || null, fecha || null, color, idCot, claveExterna, alegraId || null];
    const [result]: any = await pool.query(sql, params);

    try {
      const cotKey = idCot.toUpperCase();
      await refreshPrestadorForCot(pool, cotKey);
    } catch (e) {
      console.warn('refreshPrestadorForCot POST warning:', e);
    }

    return NextResponse.json({ ok: true, data: { affectedRows: result?.affectedRows ?? 0 } });
  } catch (err: any) {
    console.error('/api/candelario/operarios POST error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id: string = String(body?.id || '').trim();
    const colorRaw: string = String(body?.color || '').trim();
    if (!id) return NextResponse.json({ ok: false, message: 'id requerido' }, { status: 400 });
    const whitelist = new Set([
      'bg-white',
      'bg-green-200',
      'bg-blue-200',
      'bg-yellow-200',
      'bg-red-200',
    ]);
    const color = whitelist.has(colorRaw) ? colorRaw : 'bg-white';

    const pool = getDbPool();
    const [result]: any = await pool.query(
      `UPDATE app_fd_temporal SET c_bgcolor = ? WHERE id = ?`,
      [color, id]
    );

    try {
      const [rows]: any = await pool.query(
        `SELECT UPPER(REPLACE(c_cot_number,' ', '')) AS cot_key FROM app_fd_temporal WHERE id = ? LIMIT 1`,
        [id]
      );
      const cotKey: string | undefined = rows?.[0]?.cot_key;
      if (cotKey) await refreshPrestadorForCot(pool, cotKey);
    } catch (e) {
      console.warn('refreshPrestadorForCot PUT warning:', e);
    }

    return NextResponse.json({ ok: true, data: { id, c_bgcolor: color, affectedRows: result?.affectedRows ?? 0 } });
  } catch (err: any) {
    console.error('/api/candelario/operarios PUT error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    let id = (searchParams.get('id') || '').trim();
    if (!id) {
      try {
        const body = await req.json();
        id = String(body?.id || '').trim();
      } catch { }
    }
    if (!id) return NextResponse.json({ ok: false, message: 'id requerido' }, { status: 400 });

    const pool = getDbPool();
    let cotKey: string | null = null;
    try {
      const [rows]: any = await pool.query(
        `SELECT UPPER(REPLACE(c_cot_number,' ', '')) AS cot_key FROM app_fd_temporal WHERE id = ? LIMIT 1`,
        [id]
      );
      cotKey = rows?.[0]?.cot_key ?? null;
    } catch { }

    const [result]: any = await pool.query(
      `DELETE FROM app_fd_temporal WHERE id = ?`,
      [id]
    );
    try { if (cotKey) await refreshPrestadorForCot(getDbPool(), cotKey); } catch (e) { console.warn('refreshPrestadorForCot DELETE warning:', e); }
    return NextResponse.json({ ok: true, data: { id, affectedRows: result?.affectedRows ?? 0 } });
  } catch (err: any) {
    console.error('/api/candelario/operarios DELETE error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
