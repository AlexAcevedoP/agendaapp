import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export const runtime = 'nodejs';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: invoiceId } = await params;
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json({
        error: 'El email es requerido'
      }, { status: 400 });
    }

    const pool = await getDbPool();

    const updateQuery = `
      UPDATE app_fd_advance_invoice 
      SET c_mail_invoice = ?, dateModified = NOW(),
          modifiedBy = 'admin', modifiedByName = 'User Edit'
      WHERE id = ?
    `;

    await pool.execute(updateQuery, [email, invoiceId]);

    return NextResponse.json({
      success: true,
      message: 'Email actualizado correctamente'
    });

  } catch (error) {
    console.error('Error al actualizar email:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudo actualizar el email'
    }, { status: 500 });
  }
}
