import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { autenticarPanel, esErrorPanel } from '@/lib/auth-panel';
import { retirarAvisosConfirmacion, tocarTimbreAvisos } from '@/lib/avisos-confirmacion/servidor';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const auth = await autenticarPanel(request, 'agendas-asesorias');
  if (esErrorPanel(auth)) {
    return NextResponse.json({ success: false, message: auth.error }, { status: auth.status });
  }

  try {
    const { cotizacion } = await request.json();
    const desconfirmadoPor = auth.nombre || auth.email;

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
    
    console.log('🔍 Debug - Cotización a desconfirmar:', {
      cotizacion: cotizacionNormalizada,
      c_id_cot: cotizacionData.c_id_cot,
      c_cot_status: cotizacionData.c_cot_status,
      c_confirmado_calendario: confirmadoCalendario,
      c_confirmado_por: cotizacionData.c_confirmado_por,
      desconfirmadoPor: desconfirmadoPor
    });
    
    if (confirmadoCalendario !== 'si') {
      console.log('❌ Cotización no está confirmada, abortando');
      return NextResponse.json(
        { success: false, message: 'La cotización no está confirmada en el calendario' },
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
    
    const fechaDesconfirmacionBogota = `${fechaBogota.year}-${fechaBogota.month}-${fechaBogota.day} ${fechaBogota.hour}:${fechaBogota.minute}:${fechaBogota.second}`;
    
    console.log('🕐 Debug - Fecha/hora Bogotá desconfirmación:', fechaDesconfirmacionBogota);

    await pool.execute(
      'UPDATE app_fd_sol_cot SET c_confirmado_calendario = ?, c_confirmado_por = ?, d_fecha_confirmacion = ?, dateModified = NOW() WHERE c_id_cot = ?',
      ['no', desconfirmadoPor || null, fechaDesconfirmacionBogota, cotizacionData.c_id_cot]
    );

    const [clientRows] = await pool.execute(
      'SELECT id FROM app_fd_sol_cot_client WHERE id = ?',
      [cotizacionData.c_id_cot]
    );

    if (Array.isArray(clientRows) && clientRows.length > 0) {
      const clientData = clientRows[0] as any;
      await pool.execute(
        'UPDATE app_fd_sol_cot_client SET c_confirmado_calendario = ?, c_confirmado_por = ?, d_fecha_confirmacion = ?, dateModified = NOW() WHERE id = ?',
        ['no', desconfirmadoPor || null, fechaDesconfirmacionBogota, clientData.id]
      );
    }

    try {
      const retirados = await retirarAvisosConfirmacion({
        cotizacion: String(cotizacionData.c_id_cot),
        nombre: desconfirmadoPor,
        email: auth.email,
      });
      if (retirados > 0) await tocarTimbreAvisos();
    } catch (errorAviso) {
      console.error('Error al retirar el aviso de confirmación:', errorAviso);
    }

    return NextResponse.json({
      success: true,
      message: 'Cotización desconfirmada exitosamente en el calendario',
      data: {
        cotizacion: cotizacionNormalizada,
        estadoAprobacion: cotizacionData.c_cot_status,
        confirmadoCalendario: 'no',
        desconfirmadoPor: desconfirmadoPor,
        fechaDesconfirmacion: fechaDesconfirmacionBogota,
      }
    });

  } catch (error) {
    console.error('Error al desconfirmar cotización:', error);
    return NextResponse.json(
      { 
        success: false, 
        message: 'Error interno del servidor al desconfirmar la cotización' 
      },
      { status: 500 }
    );
  }
}
