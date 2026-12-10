import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotId } = await params;
    const pool = getDbPool();

    const clientQuery = `
      SELECT 
        dateCreated,
        dateModified,
        createdBy,
        createdByName,
        modifiedBy,
        modifiedByName,
        c_telefono_porteria,
        c_direccion_ph_empresa,
        c_telefono_admin,
        c_nombre_ph_empresa,
        c_nombre_admin,
        c_NIT_cliente,
        c_email_alegra,
        c_id_alegra,
        c_is_inWallet,
        c_advance_status,
        c_client_type,
        c_informes_correo,
        c_is_inWallet_indu,
        c_c_id_cot
      FROM app_fd_sol_cot_client
      WHERE id = ?
    `;

    const serviceQuery = `
      SELECT 
        id,
        dateCreated,
        dateModified,
        createdBy,
        createdByName,
        modifiedBy,
        modifiedByName,
        c_total_final,
        c_barrio_sector,
        c_cantidad_participantes,
        c_municipio,
        c_descuento,
        c_direccion_lugar_del_servicio,
        c_alquiler_indumentaria,
        c_telefono_cotizante,
        c_correo_cotizante,
        c_canal_pedido,
        c_cargo_cotizante,
        c__otro,
        c_crear,
        c_fecha_entrega_indumentaria,
        c_fecha_segunda_convocatoria,
        c_eleccion_servicio,
        c_iva,
        c_field16,
        c_subtotal,
        c_agendado_po,
        c_fecha_primera_convocatoria,
        c_nombre_cotizante,
        c_virtual,
        c_conexoin,
        c_acta,
        c_conductor,
        c_sonido,
        c_registro,
        c_sonido_qnty,
        c_virtual_qnty,
        c_registro_qnty,
        c_acta_qnty,
        c_conductor_qnty,
        c_conexion_qnty,
        c_field34,
        c_soporte_qnty,
        c_Descargar,
        c_page6_key,
        c_page2_key,
        c_page8_key,
        c_page7_key,
        c_page3_key,
        c_page4_key,
        c_page5_key,
        c_page1_key,
        c_field35,
        c_field36,
        c_iva2,
        c_field15,
        c_tercerizacion_facturable,
        c_elementos_proveedor,
        c_proveedor,
        c_operarios_agendados,
        c_url_sala,
        c_field41,
        c_totalCotizacion,
        c_indumentaria,
        c_requiere_indumentaria,
        c_notas_prereserva,
        c_cantidad,
        c_id_cot1,
        c_hora_finalizacion_asamblea,
        c_service_tags,
        c_correo_envia_informes,
        c_correo_envia_factura,
        c_requiere_envio_informes,
        c_field49,
        c_field50,
        c_cotizacion,
        c_real_user_service
      FROM app_fd_sol_cot_service
      WHERE id = ?
    `;

    const cotQuery = `
      SELECT 
        id,
        dateCreated,
        dateModified,
        createdBy,
        createdByName,
        modifiedBy,
        modifiedByName,
        c_id_cot,
        c_cot_status,
        c_color,
        c_url_sala,
        c_sol_db,
        c_approved_By
      FROM app_fd_sol_cot
      WHERE c_id_cot = ?
    `;

    const [clientData] = await pool.query(clientQuery, [cotId]);
    const [serviceData] = await pool.query(serviceQuery, [cotId]);
    const [cotData] = await pool.query(cotQuery, [cotId]);

    const clientArray = clientData as any[];
    const serviceArray = serviceData as any[];
    const cotArray = cotData as any[];


    if (!clientArray.length && !serviceArray.length && !cotArray.length) {
      return NextResponse.json(
        { error: true, message: "No se encontraron datos para esta cotización" },
        { status: 404 }
      );
    }

    const payload = {
      cliente: clientArray[0] || null,
      servicio: serviceArray[0] || null,
      cotizacion: cotArray[0] || null
    };


    return NextResponse.json(payload);
  } catch (err: any) {
    console.error("/api/agendas-asesorias/detalles error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
