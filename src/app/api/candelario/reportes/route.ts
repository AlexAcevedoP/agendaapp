import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

async function ensureTable() {
  const pool = getDbPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_fd_reports (
      id VARCHAR(64) PRIMARY KEY,
      dateCreated DATETIME NULL,
      dateModified DATETIME NULL,
      createdBy VARCHAR(64) NULL,
      createdByName VARCHAR(255) NULL,
      modifiedBy VARCHAR(64) NULL,
      modifiedByName VARCHAR(255) NULL,
      c_record_id VARCHAR(64) NULL,
      c_reports JSON NULL,
      c_show_cot TINYINT(1) DEFAULT 1,
      c_doc_status VARCHAR(5) NULL,
      c_doc_received TINYINT(1) DEFAULT 0,
      c_mega_Uploades TINYINT(1) DEFAULT 0,
      c_enviar TINYINT(1) DEFAULT 0,
      c_status_to_upload TEXT NULL,
      c_revisado_por VARCHAR(64) NULL,
      c_correo_envia_informes VARCHAR(255) NULL,
      c_fecha_envio VARCHAR(32) NULL,
      c_enviado_por VARCHAR(64) NULL
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  `);
  try {
    await pool.query(`ALTER TABLE app_fd_reports MODIFY COLUMN c_doc_status VARCHAR(5) NULL`);
  } catch {}
}

function toDdMmYyyy(d?: string | null): string | null {
  if (!d) return null;
  const mIso = d.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (mIso) {
    const [, yyyy, mm, dd] = mIso;
    return `${dd}-${mm}-${yyyy}`;
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(d)) return d;
  const tryDate = new Date(d);
  if (!isNaN(tryDate.getTime())) {
    const dd = String(tryDate.getDate()).padStart(2, '0');
    const mm = String(tryDate.getMonth() + 1).padStart(2, '0');
    const yyyy = tryDate.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }
  return null;
}

function normalizeDocStatus(v: any): boolean | null {
  if (v === null || v === undefined) return null;
  const t = typeof v;
  if (t === 'boolean') return v as boolean;
  if (t === 'number') return Number(v) === 1 ? true : Number(v) === 0 ? false : null;
  if (t === 'string') {
    const s = v.trim().toLowerCase();
    if (s === '1' || s === 'true') return true;
    if (s === '0' || s === 'false') return false;
    return null;
  }
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = (searchParams.get('id') || '').trim().toUpperCase();
    if (!id) return NextResponse.json({ ok: true, data: null });

    await ensureTable();
    const pool = getDbPool();
    const [rows] = await pool.query(`SELECT * FROM app_fd_reports WHERE UPPER(id) = ?`, [id]);
    const row = (rows as any[])[0] || null;

    if (!row) return NextResponse.json({ ok: true, data: null });

    let enviadoPorName: string | null = null;
    let revisadoPorName: string | null = null;
    try {
      if (row.c_enviado_por) {
        const [srows] = await pool.query(`SELECT c_sig_name FROM app_fd_sig_cot WHERE id = ?`, [row.c_enviado_por]);
        enviadoPorName = (srows as any[])[0]?.c_sig_name ?? null;
      }
      if (row.c_revisado_por) {
        const [s2rows] = await pool.query(`SELECT c_sig_name FROM app_fd_sig_cot WHERE id = ?`, [row.c_revisado_por]);
        revisadoPorName = (s2rows as any[])[0]?.c_sig_name ?? null;
      }
    } catch {}

    const docStatusBool = normalizeDocStatus((row as any).c_doc_status);
    return NextResponse.json({ ok: true, data: { ...row, c_doc_status: docStatusBool, enviadoPorName, revisadoPorName } });
  } catch (err: any) {
    console.error('/api/candelario/reportes GET error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawIds: string[] = Array.isArray(body?.ids) ? body.ids : [];
    const ids = rawIds.map((id) => String(id).trim().toUpperCase()).filter(Boolean);
    if (ids.length === 0) return NextResponse.json({ ok: true, data: {} });

    await ensureTable();
    const pool = getDbPool();
    const placeholders = ids.map(() => '?').join(',');
    const [rows] = await pool.query(
      `SELECT * FROM app_fd_reports WHERE UPPER(id) IN (${placeholders})`,
      ids
    );
    const result: Record<string, any> = {};
    for (const row of rows as any[]) {
      const key = String(row.id).toUpperCase();
      result[key] = { ...row, c_doc_status: normalizeDocStatus(row.c_doc_status) };
    }
    return NextResponse.json({ ok: true, data: result });
  } catch (err: any) {
    console.error('/api/candelario/reportes POST batch error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id: string = String(body?.id || '').trim().toUpperCase();
    if (!id) return NextResponse.json({ ok: false, message: 'id requerido' }, { status: 400 });

    const c_record_id: string | null = body?.recordId ?? null;
    const c_correo_envia_informes: string | null = body?.correoInformes ?? null;
    const c_enviado_por: string | null = body?.enviadoPor ?? null;
    const c_revisado_por: string | null = body?.revisadoPor ?? null;
    const c_status_to_upload: string | null = body?.anotaciones ?? null;
    const c_fecha_envio: string | null = toDdMmYyyy(body?.fechaEnvio ?? null);
    const c_doc_status: string | null =
      typeof body?.docStatus === 'boolean'
        ? (body.docStatus ? 'true' : 'false')
        : (typeof body?.docStatus === 'string' && (body.docStatus.trim().toLowerCase() === 'true' || body.docStatus.trim().toLowerCase() === 'false')
            ? body.docStatus.trim().toLowerCase()
            : null);
    const reports = Array.isArray(body?.reports) ? body.reports : null;
    const c_reports = reports ? JSON.stringify(reports) : null;

    await ensureTable();
    const pool = getDbPool();

    const now = new Date();

    await pool.query(
      `INSERT INTO app_fd_reports (
        id, dateCreated, dateModified, createdBy, createdByName, modifiedBy, modifiedByName,
        c_record_id, c_correo_envia_informes, c_enviado_por, c_revisado_por, c_status_to_upload, c_fecha_envio, c_show_cot, c_doc_status, c_reports
      ) VALUES (?, ?, ?, NULL, NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, 1, ?, ?)
      ON DUPLICATE KEY UPDATE
        dateModified = VALUES(dateModified),
        c_record_id = VALUES(c_record_id),
        c_correo_envia_informes = VALUES(c_correo_envia_informes),
        c_enviado_por = VALUES(c_enviado_por),
        c_revisado_por = VALUES(c_revisado_por),
        c_status_to_upload = VALUES(c_status_to_upload),
        c_fecha_envio = VALUES(c_fecha_envio),
        c_doc_status = COALESCE(VALUES(c_doc_status), c_doc_status),
        c_reports = COALESCE(VALUES(c_reports), c_reports)`,
      [
        id,
        now,
        now,
        c_record_id,
        c_correo_envia_informes,
        c_enviado_por,
        c_revisado_por,
        c_status_to_upload,
        c_fecha_envio,
        c_doc_status,
        c_reports,
      ]
    );

    const [rows] = await pool.query(`SELECT * FROM app_fd_reports WHERE UPPER(id) = ?`, [id]);
    const row = (rows as any[])[0] || null;
    if (!row) return NextResponse.json({ ok: true, data: null });
    const docStatusBool = normalizeDocStatus((row as any).c_doc_status);
    return NextResponse.json({ ok: true, data: { ...row, c_doc_status: docStatusBool } });
  } catch (err: any) {
    console.error('/api/candelario/reportes PUT error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
