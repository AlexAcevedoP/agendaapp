import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { GRUPO_TAGS, etiquetaDeTag, normalizarCodigo } from "@/lib/tags-servicio";
import { comentariosDeConfirmacion } from "@/lib/confirmacion-asesorias";
import { confirmacionesCliente } from "@/lib/confirmacion-cliente";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const pageSizeParam = searchParams.get("pageSize");
    const pageParam = searchParams.get("page");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const serviceType = searchParams.get("serviceType");
    const cotizacion = searchParams.get("cotizacion");
    const tagsParam = searchParams.get("tags");
    const yearParam = searchParams.get("year");
    const facturaEstado = searchParams.get("facturaEstado");
    const incluirSegunda = searchParams.get("incluirSegunda") === '1';

    const pageSizeAll = pageSizeParam === 'all';
    const pageSize = pageSizeAll ? 0 : Math.max(10, pageSizeParam ? Math.min(parseInt(pageSizeParam, 10), 2000) : 10);
    const page = Math.max(1, pageParam ? parseInt(pageParam, 10) : 1);
    const year = yearParam ? parseInt(yearParam, 10) : new Date().getFullYear();

    const pool = getDbPool();

    const norm = `UPPER(REPLACE(REPLACE(REPLACE(REPLACE(app_fd_sol_cot_service.c_fecha_primera_convocatoria,
      'a. m.', 'AM'), 'p. m.', 'PM'), 'a. m', 'AM'), 'p. m', 'PM'))`;
    const startExpr = `COALESCE(
      -- Primero intentos 12h con AM/PM
      STR_TO_DATE(${norm}, '%d-%m-%Y %h:%i %p'),
      STR_TO_DATE(${norm}, '%d/%m/%Y %h:%i %p'),
      -- Luego 24h sin AM/PM
      STR_TO_DATE(${norm}, '%d-%m-%Y %H:%i'),
      STR_TO_DATE(${norm}, '%d/%m/%Y %H:%i'),
      -- Solo fecha
      STR_TO_DATE(SUBSTRING(${norm}, 1, 10), '%d-%m-%Y')
    )`;

    const norm2 = `UPPER(REPLACE(REPLACE(REPLACE(REPLACE(app_fd_sol_cot_service.c_fecha_segunda_convocatoria,
      'a. m.', 'AM'), 'p. m.', 'PM'), 'a. m', 'AM'), 'p. m', 'PM'))`;
    const secondStartExpr = `COALESCE(
      STR_TO_DATE(${norm2}, '%d-%m-%Y %h:%i %p'),
      STR_TO_DATE(${norm2}, '%d/%m/%Y %h:%i %p'),
      STR_TO_DATE(${norm2}, '%d-%m-%Y %H:%i'),
      STR_TO_DATE(${norm2}, '%d/%m/%Y %H:%i'),
      STR_TO_DATE(SUBSTRING(${norm2}, 1, 10), '%d-%m-%Y')
    )`;

    let baseSelect = `
      SELECT 
        MAX(app_fd_sol_cot.id) as id,
        app_fd_sol_cot.c_c_status_contabilidad,
        app_fd_sol_cot.c_id_cot,
        MAX(app_fd_sol_cot.dateCreated) as dateCreated,
        MAX(app_fd_sol_cot.c_url_sala) as c_url_sala,
        MAX(app_fd_sol_cot.c_sol_db) as c_sol_db,
        MAX(app_fd_sol_cot_client.c_advance_status) as c_advance_status,
        MAX(app_fd_sol_cot_client.c_is_inWallet) as c_is_inWallet,
        MAX(app_fd_sol_cot_client.c_nombre_ph_empresa) as c_nombre_ph_empresa,
        MAX(app_fd_sol_cot_client.c_client_type) as c_client_type,
        MAX(app_fd_sol_cot_client.c_nombre_admin) as c_nombre_admin,
        MAX(app_fd_sol_cot_client.c_telefono_admin) as c_telefono_admin,
        MAX(app_fd_sol_cot_client.c_email_alegra) as c_email_alegra,
        MAX(app_fd_sol_cot_client.c_NIT_cliente) as c_NIT_cliente,
        MAX(app_fd_sol_cot_service.c_fecha_primera_convocatoria) as c_fecha_primera_convocatoria,
        MAX(app_fd_sol_cot_service.c_fecha_segunda_convocatoria) as c_fecha_segunda_convocatoria,
        MAX(app_fd_sol_cot_service.c_eleccion_servicio) as c_eleccion_servicio,
        MAX(app_fd_sol_cot_service.c_direccion_lugar_del_servicio) as c_direccion_lugar_del_servicio,
        MAX(app_fd_sol_cot_client.c_direccion_ph_empresa) as c_direccion_ph_empresa,
        MAX(app_fd_sol_cot_service.c_cantidad_participantes) as c_cantidad_participantes,
        MAX(app_fd_sol_cot_service.c_total_final) as c_total_final,
        MAX(app_fd_sol_cot_service.c_agendado_po) as c_agendado_po,
        MAX(app_fd_sol_cot_service.c_sonido_qnty) as c_sonido_qnty,
        MAX(app_fd_sol_cot_service.c_acta_qnty) as c_acta_qnty,
        MAX(app_fd_sol_cot_service.c_virtual_qnty) as c_virtual_qnty,
        MAX(app_fd_sol_cot_service.c_registro_qnty) as c_registro_qnty,
        MAX(app_fd_sol_cot_service.c_conductor_qnty) as c_conductor_qnty,
        MAX(app_fd_sol_cot_service.c_conexion_qnty) as c_conexion_qnty,
        MAX(app_fd_sol_cot_service.c_soporte_qnty) as c_soporte_qnty,
        MAX(app_fd_sol_cot_service.c_service_tags) as c_service_tags,
        MAX(app_fd_create_svt_room.c_meeting_url) as c_meeting_url,
        MAX(app_fd_create_svt_room.c_db_status) as c_db_status,
        MAX(app_fd_create_svt_room.c_zoom_user) as c_zoom_user,
        MAX(app_fd_advance_invoice.c_id_invoice) as c_id_invoice,
        MAX(app_fd_sol_cot.c_confirmado_calendario) as c_confirmado_calendario,
        MAX(app_fd_sol_cot.c_confirmado_por) as c_confirmado_por,
        MAX(app_fd_sol_cot.d_fecha_confirmacion) as d_fecha_confirmacion,
        MAX(app_fd_sol_cot_service.c_fecha_primera_convocatoria) AS start_raw,
        MAX(${startExpr}) AS start_dt,
        MAX(app_fd_sol_cot_service.c_fecha_segunda_convocatoria) AS second_raw,
        MAX(${secondStartExpr}) AS second_dt
      FROM 
        app_fd_sol_cot 
      INNER JOIN 
        app_fd_sol_cot_service
        ON app_fd_sol_cot.c_id_cot = app_fd_sol_cot_service.id
      INNER JOIN 
        app_fd_sol_cot_client
        ON app_fd_sol_cot.c_id_cot = app_fd_sol_cot_client.id
      LEFT JOIN 
        app_fd_advance_invoice
        ON app_fd_sol_cot.c_id_cot = app_fd_advance_invoice.c_id_cot
      LEFT JOIN 
        app_fd_create_svt_room
        ON app_fd_sol_cot.c_id_cot = app_fd_create_svt_room.c_cot_number
      WHERE
        app_fd_sol_cot.c_cot_status = 'approved'
    `;
    let whereParams: any[] = [];

    const soloConFactura = facturaEstado === 'con';
    const soloSinFactura = facturaEstado === 'sin';
    const filtroFacturaActivo = soloConFactura || soloSinFactura;

    const porTramo = incluirSegunda && !!from && !!to && !cotizacion && !filtroFacturaActivo;

    if (year && !porTramo) {
      baseSelect += ` AND YEAR(${startExpr}) = ?`;
      whereParams.push(year);
    }

    const invoiceExists = (extra: string) => `
      SELECT 1 FROM app_fd_advance_invoice inv
       WHERE inv.c_id_cot = app_fd_sol_cot.c_id_cot
         AND inv.c_number_invoice IS NOT NULL
         AND inv.c_number_invoice <> ''
         ${extra}`;

    if (soloConFactura) {
      baseSelect += ` AND EXISTS (${invoiceExists('')})`;
    } else if (soloSinFactura) {
      baseSelect += ` AND NOT EXISTS (${invoiceExists('')})`;
    }

    if (cotizacion) {
      const needleRaw = String(cotizacion).trim();
      const needleNum = needleRaw.replace(/[^0-9]/g, '');

      const facturaTieneLetras = /[a-zA-Z]/.test(needleRaw);
      const facturaClause = `EXISTS (${invoiceExists(
        facturaTieneLetras
          ? 'AND UPPER(inv.c_number_invoice) LIKE UPPER(?)'
          : 'AND UPPER(inv.c_number_invoice) = UPPER(?)'
      )})`;
      const facturaParam = facturaTieneLetras ? `%${needleRaw}%` : needleRaw;

      if (needleNum) {
        baseSelect += ` AND (
          UPPER(REPLACE(app_fd_sol_cot.c_id_cot, ' ', '')) = UPPER(?) OR
          UPPER(REPLACE(app_fd_sol_cot.c_id_cot, ' ', '')) = UPPER(CONCAT('COT-', ?)) OR
          UPPER(REPLACE(REPLACE(app_fd_sol_cot.c_id_cot, 'COT-', ''), 'COT', '')) = UPPER(?) OR
          app_fd_sol_cot_client.c_nombre_ph_empresa LIKE ? OR
          ${facturaClause}
        )`;
        whereParams.push(needleRaw, needleRaw, needleRaw, `%${needleRaw}%`, facturaParam);
      } else {
        baseSelect += ` AND (
          app_fd_sol_cot_client.c_nombre_ph_empresa LIKE ? OR
          ${facturaClause}
        )`;
        whereParams.push(`%${needleRaw}%`, facturaParam);
      }
    } else {
      if (from && !filtroFacturaActivo) {
        if (incluirSegunda) {
          baseSelect += ` AND DATE(COALESCE(GREATEST(${startExpr}, ${secondStartExpr}), ${startExpr})) >= ?`;
        } else {
          baseSelect += ` AND DATE(${startExpr}) >= ?`;
        }
        whereParams.push(from);
      }
      if (to && !filtroFacturaActivo) {
        baseSelect += ` AND DATE(${startExpr}) <= ?`;
        whereParams.push(to);
      }
      if (serviceType) {
        baseSelect += ` AND app_fd_sol_cot_service.c_eleccion_servicio = ?`;
        whereParams.push(serviceType);
      }
      if (tagsParam) {
        const tokens = String(tagsParam).split(/[,;]+/).map(s => s.trim()).filter(Boolean);
        if (tokens.length > 0) {
          const likes = tokens.map(() => `app_fd_sol_cot_service.c_service_tags LIKE ?`).join(' OR ');
          baseSelect += ` AND (${likes})`;
          for (const t of tokens) whereParams.push(`%${t}%`);
        }
      }
    }

    let total = 0;
    if (!cotizacion) {
      const countSql = `SELECT COUNT(DISTINCT c_id_cot) AS cnt FROM (${baseSelect}) AS sub`;
      const [cntRows]: any = await pool.query(countSql, whereParams);
      total = Number(cntRows?.[0]?.cnt ?? 0);
    }

    let dataSql = baseSelect + ` GROUP BY app_fd_sol_cot.c_id_cot ORDER BY MAX(${startExpr}) DESC`;
    const dataParams = [...whereParams];
    if (!cotizacion) {
      if (!pageSizeAll) {
        const offset = (page - 1) * pageSize;
        dataSql += ` LIMIT ? OFFSET ?`;
        dataParams.push(pageSize, offset);
      }
    } else {}

    const [rows] = await pool.query(dataSql, dataParams);

    const cotIds = (rows as any[]).map(r => String(r.c_id_cot || '').trim()).filter(Boolean);
    const operatorsMap = new Map<string, any[]>();
    const scheduledCountsMap = new Map<string, Record<string, number>>();

    if (cotIds.length > 0) {
      const [allOps]: any = await pool.query(
        `SELECT 
           t.id, t.dateCreated, t.c_c_full_name, t.c_funcion,
           COALESCE(ac.c_nit) AS c_documento,
           t.c_cot_number, t.c_id_alegra,
           h.c_moto, h.c_coronita, h.c_casa, h.c_persona, h.c_persona_nueva, h.c_bolso, h.c_grabacion
         FROM app_fd_temporal t
         LEFT JOIN app_fd_alegra_contacts ac ON t.c_id_alegra = ac.c_id_alegra AND ac.is_deleted = 0
         LEFT JOIN app_fd_0_2_1_habilidades h ON t.c_id_alegra = h.id
         WHERE t.c_cot_number IN (?)`,
        [cotIds]
      );

      const norm = (s: string) => String(s || '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}+/gu, '').trim();
      const alias = (raw: string): string => {
        const k = norm(raw);
        if (!k) return '';
        if (k === 'acta' || k === 'actas') return 'actas';
        if (k === 'conexion' || k === 'conexon' || k === 'conexión') return 'conexion';
        if (k.includes('registro')) return 'registro';
        if (k.includes('sonido')) return 'sonido';
        if (k.includes('virtual')) return 'virtual';
        if (k.includes('soporte')) return 'soporte';
        if (k.includes('conductor')) return 'conductor';
        return k;
      };

      if (Array.isArray(allOps)) {
        for (const op of allOps) {
          const cKey = String(op.c_cot_number).toUpperCase();
          if (!operatorsMap.has(cKey)) operatorsMap.set(cKey, []);
          operatorsMap.get(cKey)!.push(op);

          if (!scheduledCountsMap.has(cKey)) scheduledCountsMap.set(cKey, {});
          const counts = scheduledCountsMap.get(cKey)!;
          const fnKey = alias(op.c_funcion);
          if (fnKey) counts[fnKey] = (counts[fnKey] || 0) + 1;
        }
      }
    }

    const comentariosConfirmacion = await comentariosDeConfirmacion(
      pool,
      (rows as any[]).filter((r) => r.c_confirmado_calendario === 'si').map((r) => String(r.c_id_cot ?? ''))
    );
    const clientesConfirmados = await confirmacionesCliente(pool, (rows as any[]).map((r) => String(r.c_id_cot ?? '')));

    const [filasTags]: any = await pool.query(
      `SELECT c_value, c_label FROM app_fd_dropdowns WHERE c_grouping = ?`,
      [GRUPO_TAGS]
    );
    const etiquetasCatalogo = new Map<string, string>(
      (filasTags as any[]).map((f) => [normalizarCodigo(String(f.c_value ?? '')), String(f.c_label ?? '').trim()])
    );

    const events = (rows as any[]).map((r) => {
      const start = r.start_dt ? new Date(r.start_dt) : null;
      const second = r.second_dt ? new Date(r.second_dt) : null;
      const localTime = start ? start.toLocaleTimeString('en-US', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true }) : null;
      const modalidad = Number(r.c_virtual_qnty || 0) > 0 ? 'Asamblea Virtual' : 'Asamblea Presencial';

      const fromDbRaw = r.c_service_tags as string | null | undefined;
      let tagsOrdered: string[] | null = null;
      if (fromDbRaw && String(fromDbRaw).trim().length > 0) {
        let arr: any;
        const raw = String(fromDbRaw).trim();
        try {
          arr = JSON.parse(raw);
        } catch {
          arr = raw.split(/[,;]+/);
        }
        const cleaned = (Array.isArray(arr) ? arr : [arr])
          .map((x) => String(x ?? '').trim())
          .filter((x) => x.length > 0);
        const seen = new Set<string>();
        const mapped = cleaned.map((token) => etiquetaDeTag(token, etiquetasCatalogo)).filter((lbl) => {
          if (seen.has(lbl)) return false; seen.add(lbl); return true;
        });

        tagsOrdered = mapped;
      }

      const cKey = String(r.c_id_cot).toUpperCase();
      const required = {
        sonido: Number(r.c_sonido_qnty || 0),
        actas: Number(r.c_acta_qnty || 0),
        virtual: Number(r.c_virtual_qnty || 0),
        registro: Number(r.c_registro_qnty || 0),
        conductor: Number(r.c_conductor_qnty || 0),
        conexion: Number(r.c_conexion_qnty || 0),
        soporte: Number(r.c_soporte_qnty || 0)
      };
      const sch = scheduledCountsMap.get(cKey) || {};
      const summaryData = {
        required,
        scheduled: {
          sonido: sch['sonido'] || 0,
          registro: sch['registro'] || 0,
          virtual: sch['virtual'] || 0,
          soporte: sch['soporte'] || 0,
          actas: sch['actas'] || 0,
          conexion: sch['conexion'] || 0,
          conductor: sch['conductor'] || 0,
        }
      };

      const opsList = operatorsMap.get(cKey) || [];

      if (!tagsOrdered) {
        tagsOrdered = [];
      }
      return {
        id: String(r.c_id_cot ?? r.id),
        title: buildTitle(r),
        start: start ? start.toISOString() : null,
        end: null as string | null,
        serviceType: r.c_eleccion_servicio ?? null,
        totalCotizacion: r.c_total_final ? Number(r.c_total_final) : 0,
        meta: {
          empresa: r.c_nombre_ph_empresa ?? null,
          direccion: r.c_direccion_ph_empresa ?? r.c_direccion_lugar_del_servicio ?? null,
          color: r.c_c_status_contabilidad ?? null,
          urlSala: r.c_url_sala ?? r.c_meeting_url ?? null,
          modalidad,
          localTime,
          sourceStart: r.start_raw ?? null,
          sourceSecondStart: r.second_raw ?? r.c_fecha_segunda_convocatoria ?? null,
          secondStartISO: (second && second instanceof Date && !isNaN(second.getTime())) ? second.toISOString() : null,
          sonidoQnty: r.c_sonido_qnty ?? null,
          actaQnty: r.c_acta_qnty ?? null,
          virtualQnty: r.c_virtual_qnty ?? null,
          registroQnty: r.c_registro_qnty ?? null,
          conductorQnty: r.c_conductor_qnty ?? null,
          conexionQnty: r.c_conexion_qnty ?? null,
          c_cantidad_participantes: r.c_cantidad_participantes ?? null,
          tags: tagsOrdered,
          confirmadoCalendario: r.c_confirmado_calendario ?? null,
          confirmadoPor: r.c_confirmado_por ?? null,
          fechaConfirmacion: r.d_fecha_confirmacion ?? null,
          comentarioConfirmacion: r.c_confirmado_calendario === 'si' ? (comentariosConfirmacion.get(cKey.trim()) ?? null) : null,
          confirmadoCliente: clientesConfirmados.has(cKey.trim()) ? 'si' : null,
          confirmadoClientePor: clientesConfirmados.get(cKey.trim())?.por ?? null,
          fechaConfirmacionCliente: clientesConfirmados.get(cKey.trim())?.fecha ?? null,
          operarios: opsList,
          summary: summaryData,
          adminName: r.c_nombre_admin ?? null,
          nit: r.c_NIT_cliente ?? null,
        }
      };
    });

    const payload = { events, year, count: events.length, total: cotizacion ? events.length : total, page, pageSize: pageSizeAll ? 'all' : pageSize };
    return NextResponse.json(payload);
  } catch (err: any) {
    console.error("/api/candelario/events error:", err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { eventId, color } = body;

    if (!eventId || !color) {
      return NextResponse.json({ error: true, message: "Se requiere eventId y color" }, { status: 400 });
    }

    const pool = getDbPool();

    const updateSql = `UPDATE app_fd_sol_cot SET c_c_status_contabilidad = ? WHERE c_id_cot = ?`;
    await pool.query(updateSql, [color, eventId]);

    return NextResponse.json({ success: true, message: "Color actualizado correctamente" });
  } catch (err: any) {
    console.error("/api/candelario/events PUT error:", err);
    return NextResponse.json({ error: true, message: err.message }, { status: 500 });
  }
}

function buildTitle(r: any) {
  const p1 = r.c_eleccion_servicio ? `[${r.c_eleccion_servicio}]` : "[Servicio]";
  const p2 = r.c_nombre_ph_empresa ? ` ${r.c_nombre_ph_empresa}` : " Cliente";
  const p3 = r.c_id_cot ? ` #${r.c_id_cot}` : "";
  return `${p1}${p2}${p3}`;
}
