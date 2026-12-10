import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { guardarComentarioConfirmacion, limpiarComentarioConfirmacion } from '@/lib/confirmacion-asesorias';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { registrarAvisoConfirmacion, tocarTimbreAvisos } from '@/lib/avisos-confirmacion/servidor';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const auth = await autenticarPanel(request, 'agendas-asesorias');
  if (esErrorPanel(auth)) {
    return NextResponse.json({ success: false, message: auth.error }, { status: auth.status });
  }

  try {
    const { cotizacion, comentario } = await request.json();
    const confirmadoPor = auth.nombre || auth.email;
    const comentarioConfirmacion = limpiarComentarioConfirmacion(comentario);

    if (!cotizacion) {
      return NextResponse.json(
        { success: false, message: 'El número de cotización es requerido' },
        { status: 400 }
      );
    }

    const cotizacionNormalizada = cotizacion.toString().toUpperCase().startsWith('COT-') 
      ? cotizacion.toString().toUpperCase() 
      : `COT-${cotizacion.toString().toUpperCase()}`;

    const pool = getDbPool();

    const [cotizacionRows] = await pool.execute(
      'SELECT c_id_cot, c_cot_status, c_confirmado_calendario, c_confirmado_por FROM app_fd_sol_cot WHERE c_id_cot = ?',
      [cotizacionNormalizada]
    );

    if (!Array.isArray(cotizacionRows) || cotizacionRows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Cotización no encontrada' },
        { status: 404 }
      );
    }

    const cotizacionData = cotizacionRows[0] as any;
    const confirmadoCalendario = cotizacionData.c_confirmado_calendario;
    
    console.log('🔍 Debug - Cotización a confirmar:', {
      cotizacion: cotizacionNormalizada,
      c_id_cot: cotizacionData.c_id_cot,
      c_cot_status: cotizacionData.c_cot_status,
      c_confirmado_calendario: confirmadoCalendario,
      c_confirmado_por: cotizacionData.c_confirmado_por,
      confirmadoPor: confirmadoPor
    });
    
    if (confirmadoCalendario === 'si') {
      console.log('❌ Cotización ya confirmada, abortando');
      return NextResponse.json(
        { success: false, message: 'La cotización ya está confirmada en el calendario' },
        { status: 400 }
      );
    }

    const ahoraBogota = new Date();
    const opciones: Intl.DateTimeFormatOptions = { 
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    };
    const formatter = new Intl.DateTimeFormat('en-CA', opciones);
    const partes = formatter.formatToParts(ahoraBogota);
    const fechaBogota = partes.reduce((acc, parte) => {
      acc[parte.type] = parte.value;
      return acc;
    }, {} as any);
    
    const fechaConfirmacionBogota = `${fechaBogota.year}-${fechaBogota.month}-${fechaBogota.day} ${fechaBogota.hour}:${fechaBogota.minute}:${fechaBogota.second}`;
    
    console.log('🕐 Debug - Fecha/hora Bogotá:', fechaConfirmacionBogota);

    await guardarComentarioConfirmacion(pool, String(cotizacionData.c_id_cot), comentarioConfirmacion);

    await pool.execute(
      'UPDATE app_fd_sol_cot SET c_confirmado_calendario = ?, c_confirmado_por = ?, d_fecha_confirmacion = ?, dateModified = NOW() WHERE c_id_cot = ?',
      ['si', confirmadoPor || null, fechaConfirmacionBogota, cotizacionData.c_id_cot]
    );

    const [clientRows] = await pool.execute(
      'SELECT id FROM app_fd_sol_cot_client WHERE id = ?',
      [cotizacionData.c_id_cot]
    );

    if (Array.isArray(clientRows) && clientRows.length > 0) {
      const clientData = clientRows[0] as any;
      await pool.execute(
        'UPDATE app_fd_sol_cot_client SET c_confirmado_calendario = ?, c_confirmado_por = ?, d_fecha_confirmacion = ?, dateModified = NOW() WHERE id = ?',
        ['si', confirmadoPor || null, fechaConfirmacionBogota, clientData.id]
      );
    }

    try {
      await registrarAvisoConfirmacion({
        cotizacion: String(cotizacionData.c_id_cot),
        comentario: comentarioConfirmacion,
        nombre: confirmadoPor,
        email: auth.email,
      });
      await tocarTimbreAvisos();
    } catch (errorAviso) {
      console.error('Error al registrar el aviso de confirmación:', errorAviso);
    }

    return NextResponse.json({
      success: true,
      message: 'Cotización confirmada exitosamente en el calendario',
      data: {
        cotizacion: cotizacionNormalizada,
        estadoAprobacion: cotizacionData.c_cot_status,
        confirmadoCalendario: 'si',
        confirmadoPor: confirmadoPor,
        fechaConfirmacion: fechaConfirmacionBogota,
        comentario: comentarioConfirmacion,
      }
    });

  } catch (error) {
    console.error('Error al confirmar cotización:', error);
    return NextResponse.json(
      { 
        success: false, 
        message: 'Error interno del servidor al confirmar la cotización' 
      },
      { status: 500 }
    );
  }
}
