import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { sincronizarReservasPorEstadoCotizacion } from "@/lib/reservas-admin";
import { sincronizarReservasDesdeItems } from "@/lib/reservas-desde-items";

export const runtime = 'nodejs';

export async function PUT(
  req: NextRequest, 
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotizacionId } = await params;
    const body = await req.json();
    const { status, approvedBy, userName } = body;

    console.log("=== ACTUALIZANDO ESTADO COTIZACIÓN ===");
    console.log("Cotización ID:", cotizacionId);
    console.log("Nuevo estado:", status);
    console.log("Aprobado por:", approvedBy);
    console.log("Modificado por:", userName);

    if (!cotizacionId || !status) {
      console.error("❌ Error: ID de cotización y estado son requeridos");
      return NextResponse.json({ 
        error: true, 
        message: "ID de cotización y estado son requeridos" 
      }, { status: 400 });
    }

    const allowedStatuses = ['approved', 'not_approved', 'waiting'];
    if (!allowedStatuses.includes(status)) {
      console.error("❌ Error: Estado no permitido:", status);
      return NextResponse.json({ 
        error: true, 
        message: `Estado no permitido: ${status}` 
      }, { status: 400 });
    }

    const pool = getDbPool();

    const query = `
      UPDATE app_fd_sol_cot 
      SET c_cot_status = ?, 
          dateModified = NOW(),
          modifiedBy = 'admin',
          modifiedByName = ?,
          c_approved_By = ?
      WHERE c_id_cot = ?
    `;

    console.log("📝 Query SQL:", query);
    console.log("📝 Parámetros:", [status, userName || 'admin', approvedBy || null, cotizacionId]);

    const result = await pool.query(query, [
      status,
      userName || 'admin',
      approvedBy || null,
      cotizacionId
    ]);

    console.log("✅ Resultado query:", result);
    console.log("📊 Filas afectadas:", (result as any).affectedRows);

    if ((result as any).affectedRows === 0) {
      console.error("❌ Error: No se actualizó ninguna fila");
      return NextResponse.json({ 
        error: true, 
        message: "No se encontró la cotización o no se actualizó" 
      }, { status: 404 });
    }

    console.log("✅ Actualización exitosa");

    let reservas: { actualizadas: number; nuevoEstado: string | null } | null = null;
    let reservasWarning: string | null = null;
    let reservasAlertas: string[] = [];
    const usuarioReservas = userName || 'admin';
    try {
      if (status === 'not_approved') {
        reservas = await sincronizarReservasPorEstadoCotizacion(
          cotizacionId,
          status,
          usuarioReservas
        );
        console.log("📦 Reservas canceladas por cotización no aprobada:", reservas);
      } else {
        const desdeItems = await sincronizarReservasDesdeItems(cotizacionId, usuarioReservas);
        reservasAlertas = desdeItems.avisos
          .filter((aviso) => aviso.nivel === 'critico')
          .map((aviso) => aviso.mensaje);

        reservas = desdeItems.sincronizado
          ? {
              actualizadas: desdeItems.cambios.length,
              nuevoEstado: status === 'approved' ? 'confirmada' : 'tentativa',
            }
          : await sincronizarReservasPorEstadoCotizacion(
              cotizacionId,
              status,
              usuarioReservas
            );

        console.log("📦 Reservas derivadas de los ítems:", {
          sincronizado: desdeItems.sincronizado,
          motivo: desdeItems.motivo,
          cambios: desdeItems.cambios,
          alertas: reservasAlertas,
        });
      }
    } catch (reservasError: any) {
      console.error("⚠️ No se pudieron sincronizar las reservas de equipos:", reservasError);
      reservasWarning =
        "El estado se guardó, pero no se pudieron actualizar las reservas de equipos. Revísalas en Agendas › Logística.";
    }

    return NextResponse.json({
      success: true,
      message: "Estado actualizado correctamente",
      data: {
        status,
        approvedBy,
        approvedDate: status === 'approved' ? new Date() : null,
        reservas
      },
      reservasWarning,
      reservasAlertas
    });

  } catch (err: any) {
    console.error("❌ Error en PUT /api/agendas-asesorias/cotizacion/[id]/status:", err);
    console.error("Stack trace:", err.stack);
    return NextResponse.json({ 
      error: true, 
      message: err.message 
    }, { status: 500 });
  }
}
