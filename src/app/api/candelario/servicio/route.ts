import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = (searchParams.get('id') || '').trim().toUpperCase();
    if (!id) return NextResponse.json({ ok: true, data: null });

    const pool = getDbPool();
    const [rows] = await pool.query(
      `SELECT c_hora_finalizacion_asamblea, c_correo_envia_informes, c_correo_envia_factura, c_correo_cotizante, c_requiere_envio_informes FROM app_fd_sol_cot_service WHERE UPPER(id) = ?`,
      [id]
    );
    const row = (rows as any[])[0] || null;
    return NextResponse.json({ ok: true, data: row });
  } catch (err: any) {
    console.error('/api/candelario/servicio GET error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}

function toDdMmYyyyHhMmA(iso: string): string | null {
  if (!iso || typeof iso !== 'string') return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, yyyy, mm, dd, HH, MM] = m;
  let hh = Number(HH);
  const min = Number(MM);
  const ap = hh >= 12 ? 'pm' : 'am';
  hh = hh % 12;
  if (hh === 0) hh = 12;
  const hhStr = String(hh).padStart(2, '0');
  const minStr = String(min).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hhStr}:${minStr} ${ap}`;
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id: string = String(body?.id || '').trim().toUpperCase();
    
    const horaFinISO = body?.horaFinISO !== undefined ? body?.horaFinISO : undefined;
    const primeraConvocatoriaISO = body?.primeraConvocatoriaISO !== undefined ? body?.primeraConvocatoriaISO : undefined;
    const segundaConvocatoriaISO = body?.segundaConvocatoriaISO !== undefined ? body?.segundaConvocatoriaISO : undefined;
    
    if (!id) return NextResponse.json({ ok: false, message: 'id requerido' }, { status: 400 });
    
    const pool = getDbPool();
    let updateFields: string[] = [];
    let updateValues: any[] = [];
    
    if (horaFinISO !== undefined) {
      if (horaFinISO === null) {
        updateFields.push('c_hora_finalizacion_asamblea = NULL');
      } else {
        const horaFin = toDdMmYyyyHhMmA(String(horaFinISO).trim());
        if (!horaFin) return NextResponse.json({ ok: false, message: 'horaFinISO inválido' }, { status: 400 });
        updateFields.push('c_hora_finalizacion_asamblea = ?');
        updateValues.push(horaFin);
      }
    }
    
    if (primeraConvocatoriaISO !== undefined) {
      if (primeraConvocatoriaISO === null) {
        updateFields.push('c_fecha_primera_convocatoria = NULL');
      } else {
        const primeraConvocatoria = toDdMmYyyyHhMmA(String(primeraConvocatoriaISO).trim());
        if (!primeraConvocatoria) return NextResponse.json({ ok: false, message: 'primeraConvocatoriaISO inválido' }, { status: 400 });
        updateFields.push('c_fecha_primera_convocatoria = ?');
        updateValues.push(primeraConvocatoria);
      }
    }
    
    if (segundaConvocatoriaISO !== undefined) {
      if (segundaConvocatoriaISO === null) {
        updateFields.push('c_fecha_segunda_convocatoria = NULL');
      } else {
        const segundaConvocatoria = toDdMmYyyyHhMmA(String(segundaConvocatoriaISO).trim());
        if (!segundaConvocatoria) return NextResponse.json({ ok: false, message: 'segundaConvocatoriaISO inválido' }, { status: 400 });
        updateFields.push('c_fecha_segunda_convocatoria = ?');
        updateValues.push(segundaConvocatoria);
      }
    }
    
    if (updateFields.length === 0) {
      return NextResponse.json({ ok: false, message: 'Se requiere al menos un campo para actualizar' }, { status: 400 });
    }
    
    updateValues.push(id);
    
    const [result]: any = await pool.query(
      `UPDATE app_fd_sol_cot_service SET ${updateFields.join(', ')} WHERE UPPER(id) = ?`,
      updateValues
    );

    const responseData: any = { id, affectedRows: result?.affectedRows ?? 0 };
    if (horaFinISO !== undefined) {
      if (horaFinISO === null) {
        responseData.c_hora_finalizacion_asamblea = null;
      } else {
        const horaFin = toDdMmYyyyHhMmA(String(horaFinISO).trim());
        responseData.c_hora_finalizacion_asamblea = horaFin;
      }
    }
    if (primeraConvocatoriaISO !== undefined) {
      if (primeraConvocatoriaISO === null) {
        responseData.c_fecha_primera_convocatoria = null;
      } else {
        const primeraConvocatoria = toDdMmYyyyHhMmA(String(primeraConvocatoriaISO).trim());
        responseData.c_fecha_primera_convocatoria = primeraConvocatoria;
      }
    }
    if (segundaConvocatoriaISO !== undefined) {
      if (segundaConvocatoriaISO === null) {
        responseData.c_fecha_segunda_convocatoria = null;
      } else {
        const segundaConvocatoria = toDdMmYyyyHhMmA(String(segundaConvocatoriaISO).trim());
        responseData.c_fecha_segunda_convocatoria = segundaConvocatoria;
      }
    }

    return NextResponse.json({ ok: true, data: responseData });
  } catch (err: any) {
    console.error('/api/candelario/servicio PUT error:', err);
    return NextResponse.json({ ok: false, message: err.message }, { status: 500 });
  }
}
