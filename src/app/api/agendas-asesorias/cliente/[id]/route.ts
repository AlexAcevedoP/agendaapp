import { NextRequest, NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";

export const runtime = 'nodejs';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotId } = await params;
    const body = await req.json();

    const pool = getDbPool();

    const updateQuery = `
      UPDATE app_fd_sol_cot_client
      SET 
        c_NIT_cliente = ?,
        c_nombre_ph_empresa = ?,
        c_direccion_ph_empresa = ?,
        c_email_alegra = ?,
        c_nombre_admin = ?,
        c_telefono_porteria = ?,
        c_telefono_admin = ?,
        c_is_inWallet = ?,
        c_is_inWallet_indu = ?,
        dateModified = NOW(),
        modifiedByName = 'System Update'
      WHERE id = ?
    `;

    const updateParams = [
      body.c_NIT_cliente,
      body.c_nombre_ph_empresa,
      body.c_direccion_ph_empresa,
      body.c_email_alegra,
      body.c_nombre_admin,
      body.c_telefono_porteria,
      body.c_telefono_admin,
      body.c_is_inWallet,
      body.c_is_inWallet_indu,
      cotId
    ];

    await pool.query(updateQuery, updateParams);

    const selectQuery = `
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

    const [updatedData] = await pool.query(selectQuery, [cotId]);
    const clientArray = updatedData as any[];

    return NextResponse.json({
      success: true,
      cliente: clientArray[0] || null
    });

  } catch (err: any) {
    console.error("/api/agendas-asesorias/cliente error:", err);
    return NextResponse.json(
      { error: true, message: err.message },
      { status: 500 }
    );
  }
}
