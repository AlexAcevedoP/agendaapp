import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const pool = getDbPool();

    const mode = searchParams.get("mode");
    if (mode === 'search-cots') {
      const q = (searchParams.get("q") ?? '').trim();
      if (!q || q.length < 2) {
        return NextResponse.json({ results: [] });
      }
      const needle = q.replace(/\D/g, '');
      const conditions: string[] = [
        "s.c_cot_status = 'approved'",
        "svc.c_eleccion_servicio IN ('servicio','reseller')",
        "svc.c_service_tags LIKE '%relatoria_acta%'",
      ];
      const params: any[] = [];

      if (needle) {
        conditions.push("(s.c_id_cot LIKE ? OR REPLACE(s.c_id_cot, 'COT-', '') LIKE ? OR cli.c_nombre_ph_empresa LIKE ?)");
        params.push(`%${needle}%`, `%${needle}%`, `%${q}%`);
      } else {
        conditions.push("cli.c_nombre_ph_empresa LIKE ?");
        params.push(`%${q}%`);
      }

      const [rows]: any = await pool.query(
        `SELECT DISTINCT s.c_id_cot AS cot_id, cli.c_nombre_ph_empresa AS nombre,
                svc.c_fecha_primera_convocatoria AS fecha_primera
         FROM app_fd_sol_cot s
         JOIN app_fd_sol_cot_service svc ON s.c_id_cot = svc.id
         JOIN app_fd_sol_cot_client cli ON s.c_id_cot = cli.id
         WHERE ${conditions.join(' AND ')}
         ORDER BY s.c_id_cot DESC
         LIMIT 20`,
        params
      );

      const results = (rows as any[]).map(r => ({
        cot_id: String(r.cot_id),
        nombre: String(r.nombre || ''),
        fechaPrimera: r.fecha_primera ? String(r.fecha_primera) : null,
      }));

      return NextResponse.json({ results });
    }

    const yearParam = searchParams.get("year");
    const pageParam = searchParams.get("page");
    const pageSizeParam = searchParams.get("pageSize");
    const cotSearch = searchParams.get("cotSearch");
    const estadoFilter = searchParams.get("estado");
    const prestadorFilter = searchParams.get("prestador");

    const year = yearParam ? parseInt(yearParam, 10) : new Date().getFullYear();
    const pageSize = Math.max(10, pageSizeParam ? Math.min(parseInt(pageSizeParam, 10), 2000) : 10);
    const page = Math.max(1, pageParam ? parseInt(pageParam, 10) : 1);

    const conditions: string[] = ["service_type IN ('servicio','manual')", "(YEAR(start_dt) = ? OR start_dt IS NULL)"];
    const params: any[] = [year];

    conditions.push(`(service_type = 'manual'
      OR prestador IS NOT NULL
      OR EXISTS (SELECT 1 FROM app_fd_sol_cot s
                  WHERE s.c_id_cot = relatorias_actas.cot_id
                    AND s.c_cot_status = 'approved'))`);

    if (cotSearch) {
      const needleRaw = cotSearch.trim();
      const needleNumeric = cotSearch.replace(/\D/g, '');
      if (needleNumeric) {
        conditions.push("(cot_id LIKE ? OR REPLACE(cot_id, 'COT-', '') LIKE ? OR nombre LIKE ?)");
        params.push(`%${needleNumeric}%`, `%${needleNumeric}%`, `%${needleRaw}%`);
      } else {
        conditions.push("nombre LIKE ?");
        params.push(`%${needleRaw}%`);
      }
    }
    if (estadoFilter) {
      conditions.push("estado = ?");
      params.push(estadoFilter);
    }
    if (prestadorFilter) {
      conditions.push("prestador LIKE ?");
      params.push(`%${prestadorFilter}%`);
    }

    const whereClause = conditions.join(" AND ");

    const [cntRows]: any = await pool.query(
      `SELECT COUNT(*) AS cnt FROM relatorias_actas WHERE ${whereClause}`,
      params
    );
    const total = Number(cntRows?.[0]?.cnt ?? 0);

    const offset = (page - 1) * pageSize;
    const [rows]: any = await pool.query(
      `SELECT cot_id, nombre, service_type, start_dt, second_start_dt,
              fecha_manda_hacer, duracion_audio, prestador,
              fecha_entrega_estimada, fecha_entrega_prestador, estado,
              fecha_subida_drive, tags, notificacion
         FROM relatorias_actas
        WHERE ${whereClause}
        ORDER BY start_dt DESC
        LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    const events = (rows as any[]).map(r => {
      const toISO = (d: any) => {
        const dt = d ? new Date(d) : null;
        return dt && !isNaN(dt.getTime()) ? dt.toISOString() : null;
      };
      return {
        id: String(r.cot_id),
        cot: String(r.cot_id),
        title: r.nombre ? `${r.nombre}` : '',
        serviceType: r.service_type ?? 'servicio',
        start: toISO(r.start_dt),
        fechaMandaHacer: toISO(r.fecha_manda_hacer),
        duracionAudio: r.duracion_audio ?? null,
        prestador: r.prestador ?? null,
        fechaEntregaEstimada: toISO(r.fecha_entrega_estimada),
        fechaEntregaPrestador: toISO(r.fecha_entrega_prestador),
        estado: r.estado ?? null,
        fechaSubidaDrive: toISO(r.fecha_subida_drive),
        notificacion: r.notificacion === 1 || r.notificacion === true ? true : false,
      };
    });

    return NextResponse.json({ events, total, page, pageSize, year });
  } catch (err: any) {
    console.error("/api/relatorias error:", err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const cot_id = String(body?.cot_id ?? body?.cot ?? body?.id ?? '').trim();
    if (!cot_id) return NextResponse.json({ error: true, message: 'cot_id requerido' }, { status: 400 });

    const pool = getDbPool();
    const updates: string[] = [];
    const params: any[] = [];

    if (body?.estado !== undefined) {
      const estadoRaw = String(body.estado).trim();
      if (estadoRaw) {
        const map: Record<string, string> = {
          'FINALIZADA': 'FINALIZADA',
          'FINALIZADO': 'FINALIZADA',
          'EN PROCESO': 'EN PROCESO',
          'PROCESO': 'EN PROCESO',
          'PENDIENTE': 'PENDIENTE',
          'CANCELADA': 'CANCELADA',
          'CANCELADO': 'CANCELADA',
          'DEVOLUCION': 'DEVOLUCIÓN',
          'DEVOLUCIÓN': 'DEVOLUCIÓN',
        };
        const key = estadoRaw.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const normalized = map[key] ?? null;
        if (!normalized) {
          return NextResponse.json({ error: true, message: 'estado inválido' }, { status: 400 });
        }
        updates.push('estado = ?');
        params.push(normalized);
        if (normalized === 'FINALIZADA') {
          updates.push('notificacion = 1');
        }
      }
    }

    if (body?.duracionAudio !== undefined) {
      const val = body.duracionAudio === null ? null : String(body.duracionAudio).trim();
      updates.push('duracion_audio = ?');
      params.push(val || null);
    }

    if (body?.fechaMandaHacer !== undefined) {
      const val = body.fechaMandaHacer;
      if (val === null || val === '') {
        updates.push('fecha_manda_hacer = NULL');
      } else {
        const dt = new Date(val);
        if (!isNaN(dt.getTime())) {
          updates.push('fecha_manda_hacer = ?');
          params.push(dt);
        }
      }
    }

    if (body?.fechaEntregaEstimada !== undefined) {
      const val = body.fechaEntregaEstimada;
      if (val === null || val === '') {
        updates.push('fecha_entrega_estimada = NULL');
      } else {
        const dt = new Date(val);
        if (!isNaN(dt.getTime())) {
          updates.push('fecha_entrega_estimada = ?');
          params.push(dt);
        }
      }
    }

    if (body?.fechaEntregaPrestador !== undefined) {
      const val = body.fechaEntregaPrestador;
      if (val === null || val === '') {
        updates.push('fecha_entrega_prestador = NULL');
      } else {
        const dt = new Date(val);
        if (!isNaN(dt.getTime())) {
          updates.push('fecha_entrega_prestador = ?');
          params.push(dt);
        }
      }
    }

    if (body?.fechaSubidaDrive !== undefined) {
      const val = body.fechaSubidaDrive;
      if (val === null || val === '') {
        updates.push('fecha_subida_drive = NULL');
      } else {
        const dt = new Date(val);
        if (!isNaN(dt.getTime())) {
          updates.push('fecha_subida_drive = ?');
          params.push(dt);
        }
      }
    }

    if (body?.notificacion !== undefined) {
      const val = !!body.notificacion ? 1 : 0;
      updates.push('notificacion = ?');
      params.push(val);
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: true, message: 'No hay campos para actualizar' }, { status: 400 });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(cot_id);

    const sql = `UPDATE relatorias_actas SET ${updates.join(', ')} WHERE cot_id = ?`;
    const [res]: any = await pool.query(sql, params);

    return NextResponse.json({ ok: true, affectedRows: res?.affectedRows ?? 0, cot_id });
  } catch (err: any) {
    console.error('/api/relatorias PATCH error:', err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cot_id = String(body?.cot_id ?? '').trim();
    const nombre = String(body?.nombre ?? '').trim();
    const start_dt = body?.start_dt ?? null;

    if (!cot_id) {
      return NextResponse.json({ error: true, message: 'Se requiere un identificador (cot_id)' }, { status: 400 });
    }
    if (!nombre) {
      return NextResponse.json({ error: true, message: 'Se requiere un nombre' }, { status: 400 });
    }
    if (!start_dt) {
      return NextResponse.json({ error: true, message: 'Se requiere la fecha de asamblea' }, { status: 400 });
    }
    const startDt = new Date(start_dt);
    if (isNaN(startDt.getTime())) {
      return NextResponse.json({ error: true, message: 'Fecha de asamblea inválida' }, { status: 400 });
    }

    const pool = getDbPool();

    const [existing]: any = await pool.query(
      'SELECT cot_id FROM relatorias_actas WHERE cot_id = ?',
      [cot_id]
    );
    if (existing && existing.length > 0) {
      return NextResponse.json({ error: true, message: `El identificador ${cot_id} ya existe` }, { status: 409 });
    }

    let prestador: string | null = null;

    try {
        const cotKey = cot_id.toUpperCase().replace(/\s/g, '');
        const [prestRows]: any = await pool.query(
          `SELECT GROUP_CONCAT(c_c_full_name ORDER BY dateCreated SEPARATOR ', ') AS prestadores
           FROM app_fd_temporal
           WHERE UPPER(c_funcion) LIKE '%ACTA%'
             AND UPPER(REPLACE(c_cot_number, ' ', '')) = ?
           GROUP BY UPPER(REPLACE(c_cot_number, ' ', ''))`,
          [cotKey]
        );
        if (prestRows && prestRows.length > 0 && prestRows[0].prestadores) {
          prestador = String(prestRows[0].prestadores).substring(0, 128);
        }
    } catch (_e) {}

    await pool.query(
      `INSERT INTO relatorias_actas (cot_id, nombre, service_type, start_dt, estado, prestador)
       VALUES (?, ?, 'manual', ?, 'PENDIENTE', ?)`,
      [cot_id, nombre, startDt, prestador]
    );

    return NextResponse.json({ ok: true, cot_id });
  } catch (err: any) {
    console.error('/api/relatorias POST error:', err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}
