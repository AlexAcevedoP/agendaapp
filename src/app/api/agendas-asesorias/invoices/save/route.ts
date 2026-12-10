import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const { cotizacionId, invoice } = await request.json();

    if (!cotizacionId || !invoice) {
      return NextResponse.json({
        error: 'Se requieren cotizacionId e invoice'
      }, { status: 400 });
    }

    const pool = await getDbPool();

    const invoiceId = crypto.randomUUID();

    let invoiceNumber = `CA${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;
    if (invoice.numberTemplate && invoice.numberTemplate.fullNumber) {
      invoiceNumber = invoice.numberTemplate.fullNumber;
    } else if (invoice.number) {
      invoiceNumber = invoice.number;
    }

    const insertQuery = `
      INSERT INTO app_fd_advance_invoice (
        id, dateCreated, dateModified, createdBy, createdByName,
        modifiedBy, modifiedByName, c_id_invoice, c_id_cot, c_number_invoice,
        c_total, c_created, c_paid, c_id_form, c_mail_invoice,
        c_refund, c_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await pool.execute(insertQuery, [
      invoiceId,
      new Date(),
      new Date(),
      'admin',
      'Invoice Creation',
      'admin',
      'Invoice Creation',
      invoice.id || `INV-${Date.now()}`,
      cotizacionId,
      invoiceNumber,
      invoice.total || 0,
      invoice.date || new Date().toISOString().split('T')[0],
      invoice.totalPaid || 0,
      '',
      '',
      0,
      invoice.status || 'draft'
    ]);

    console.log('Factura guardada en base de datos local:', invoiceId);

    return NextResponse.json({
      success: true,
      message: 'Factura guardada correctamente',
      invoiceId: invoiceId,
      invoiceNumber: invoiceNumber
    });

  } catch (error) {
    console.error('Error al guardar factura:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudo guardar la factura'
    }, { status: 500 });
  }
}
