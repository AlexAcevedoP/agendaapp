import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotizacionId } = await params;
    const pool = await getDbPool();

    const cotizacionQuery = `
      SELECT 
        s.id,
        s.c_nombre_cotizante,
        s.c_correo_cotizante,
        s.c_telefono_cotizante,
        s.c_cargo_cotizante,
        s.c_direccion_lugar_del_servicio,
        s.c_municipio,
        s.c_barrio_sector,
        s.c_cantidad_participantes,
        s.c_fecha_primera_convocatoria,
        s.c_fecha_segunda_convocatoria,
        s.c_hora_finalizacion_asamblea,
        s.c_correo_envia_factura,
        s.c_requiere_envio_informes,
        s.c_service_tags,
        s.c_virtual_qnty,
        s.c_sonido_qnty,
        s.c_registro_qnty,
        s.c_acta_qnty,
        s.c_conductor_qnty,
        s.c_conexion_qnty,
        s.c_soporte_qnty,
        s.c_total_final,
        s.c_subtotal,
        s.c_descuento,
        s.c_iva,
        s.dateCreated,
        s.dateModified,
        c.c_id_alegra,
        c.c_NIT_cliente,
        c.c_nombre_ph_empresa,
        c.c_nombre_admin,
        c.c_direccion_ph_empresa,
        c.c_telefono_porteria,
        c.c_telefono_admin,
        c.c_informes_correo,
        c.c_email_alegra
      FROM app_fd_sol_cot_service s
      LEFT JOIN app_fd_sol_cot_client c ON s.id = c.id
      WHERE s.id = ?
    `;

    const [cotizacionRows] = await pool.execute(cotizacionQuery, [cotizacionId]);
    const cotizacionData = (cotizacionRows as any[])[0];

    if (!cotizacionData) {
      return NextResponse.json({
        error: 'Cotización no encontrada',
        message: `No se encontró la cotización con ID: ${cotizacionId}`
      }, { status: 404 });
    }

    const itemsQuery = `
      SELECT 
        id,
        c_nombre_dp,
        c_descripcion,
        c_precio,
        c_total,
        c_impuesto,
        c_fk,
        c_descuento,
        c_name,
        c_cantidad,
        c_descuento_val,
        c_val_iva,
        c_id_alegra,
        c_subtotal
      FROM app_fd_plantilla_cotizacion 
      WHERE c_fk = ?
      ORDER BY dateCreated ASC
    `;

    const [itemsRows] = await pool.execute(itemsQuery, [cotizacionId]);
    const itemsData = itemsRows as any[];

    console.log('🔍 Items encontrados para cotización:', cotizacionId);
    console.log('📊 Número de items:', itemsData.length);
    console.log('📋 Items data:', JSON.stringify(itemsData, null, 2));

    const transformedItems = itemsData.map(item => ({
      id: item.c_id_alegra || item.id,
      description: item.c_name || item.c_nombre_dp || item.c_descripcion,
      quantity: item.c_cantidad || 1,
      price: parseFloat(item.c_precio) || 0,
      discount: parseFloat(item.c_descuento) || 0,
      tax: parseFloat(item.c_impuesto) || 0,
      total: parseFloat(item.c_total) || 0,
      subtotal: parseFloat(item.c_subtotal) || 0,
      iva_value: parseFloat(item.c_val_iva) || 0
    }));

    const clienteData = {
      success: true,
      cliente: {
        id: cotizacionData.c_id_alegra || '',
        name: cotizacionData.c_nombre_ph_empresa || cotizacionData.c_nombre_cotizante || 'Cliente',
        email: cotizacionData.c_email_alegra || cotizacionData.c_correo_cotizante || '',
        phone: cotizacionData.c_telefono_admin || cotizacionData.c_telefono_cotizante || '',
        position: cotizacionData.c_cargo_cotizante || '',
        company: cotizacionData.c_nombre_ph_empresa || 'Empresa',
        nit: cotizacionData.c_NIT_cliente || '',
        c_nombre_ph_empresa: cotizacionData.c_nombre_ph_empresa || '',
        c_nombre_admin: cotizacionData.c_nombre_admin || '',
        c_telefono_porteria: cotizacionData.c_telefono_porteria || '',
        c_telefono_admin: cotizacionData.c_telefono_admin || '',
        c_informes_correo: cotizacionData.c_informes_correo || '',
        c_email_alegra: cotizacionData.c_email_alegra || '',
        c_id_alegra: cotizacionData.c_id_alegra || ''
      },
      cotizacion: {
        id: cotizacionData.id,
        c_id_cot: cotizacionData.id,
        servicio: {
          direccion: cotizacionData.c_direccion_ph_empresa || cotizacionData.c_direccion_lugar_del_servicio || '',
          municipio: cotizacionData.c_municipio || '',
          barrio: cotizacionData.c_barrio_sector || '',
          participantes: cotizacionData.c_cantidad_participantes || '0',
          fecha_primera_convocatoria: cotizacionData.c_fecha_primera_convocatoria || '',
          fecha_segunda_convocatoria: cotizacionData.c_fecha_segunda_convocatoria || '',
          hora_finalizacion: cotizacionData.c_hora_finalizacion_asamblea || '',
          correo_factura: cotizacionData.c_correo_envia_factura || '',
          requiere_informes: cotizacionData.c_requiere_envio_informes || '',
          service_tags: cotizacionData.c_service_tags || '',
          cantidades: {
            virtual: cotizacionData.c_virtual_qnty || '0',
            sonido: cotizacionData.c_sonido_qnty || '0',
            registro: cotizacionData.c_registro_qnty || '0',
            acta: cotizacionData.c_acta_qnty || '0',
            conductor: cotizacionData.c_conductor_qnty || '0',
            conexion: cotizacionData.c_conexion_qnty || '0',
            soporte: cotizacionData.c_soporte_qnty || '0'
          },
          totales: {
            subtotal: cotizacionData.c_subtotal || '0',
            descuento: cotizacionData.c_descuento || '0',
            iva: cotizacionData.c_iva || '0',
            total_final: cotizacionData.c_total_final || '0'
          }
        },
        fechas: {
          creado: cotizacionData.dateCreated,
          modificado: cotizacionData.dateModified
        }
      },
      data: {
        data: transformedItems
      }
    };

    return NextResponse.json(clienteData);

  } catch (error) {
    console.error('Error al obtener datos de cotización:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudieron obtener los datos de la cotización'
    }, { status: 500 });
  }
}
