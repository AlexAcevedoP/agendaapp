import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';

export const runtime = 'nodejs';

const ALEGRA_API_TOKEN = process.env.NEXT_PUBLIC_ALEGRA_APP_API_TOKEN;
const ALEGRA_API_URL = 'https://api.alegra.com/api/v1';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotizacionId } = await params;
    const pool = await getDbPool();

    const existingQuery = `
      SELECT * FROM app_fd_advance_invoice 
      WHERE c_id_cot = ? 
      ORDER BY dateCreated DESC
    `;
    
    const [existingRows] = await pool.execute(existingQuery, [cotizacionId]);
    const existingInvoices = existingRows as any[];

    let alegraInvoices: any[] = [];

    const existingAlegraIds = existingInvoices
      .map((inv: any) => inv.c_id_invoice)
      .filter((id: any) => !!id);

    if (existingAlegraIds.length > 0) {
      alegraInvoices = await fetchInvoicesFromAlegraByIds(existingAlegraIds);
    } else {
      alegraInvoices = await fetchInvoicesFromAlegra(cotizacionId);
    }
    
    const syncedInvoices = [];
    for (const alegraInvoice of alegraInvoices) {
      const existing = existingInvoices.find(inv => inv.c_id_invoice === alegraInvoice.id);
      
      const invoiceData = {
        c_number_invoice: alegraInvoice.numberTemplate?.fullNumber || '',
        c_total: alegraInvoice.total || 0,
        c_created: alegraInvoice.date || null,
        c_paid: alegraInvoice.totalPaid || 0,
        c_id_cot: cotizacionId,
        c_status: alegraInvoice.status || 'open',
        c_refund: alegraInvoice.status === 'refund' ? 1 : 0,
        c_voided: alegraInvoice.status === 'voided' ? 1 : 0,
        c_mail_invoice: existing?.c_mail_invoice || false,
        c_id_invoice: alegraInvoice.id,
      };
      
      if (existing) {
        const updateQuery = `
          UPDATE app_fd_advance_invoice 
          SET c_number_invoice = ?, c_total = ?, c_created = ?, c_paid = ?, 
              c_status = ?, c_refund = ?, c_voided = ?, dateModified = NOW(),
              modifiedBy = 'admin', modifiedByName = 'Alegra Sync'
          WHERE id = ?
        `;
        
        await pool.execute(updateQuery, [
          invoiceData.c_number_invoice, invoiceData.c_total, invoiceData.c_created,
          invoiceData.c_paid, invoiceData.c_status, invoiceData.c_refund, 
          invoiceData.c_voided, existing.id
        ]);
        
        syncedInvoices.push({ ...invoiceData, id: existing.id });
      } else {
        const insertQuery = `
          INSERT INTO app_fd_advance_invoice (
            id, dateCreated, dateModified, createdBy, createdByName,
            modifiedBy, modifiedByName, c_id_invoice, c_id_cot, c_number_invoice,
            c_total, c_created, c_paid, c_id_form, c_mail_invoice,
            c_refund, c_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        
        const invoiceId = `INV-${cotizacionId}-${Date.now()}`;
        await pool.execute(insertQuery, [
          invoiceId, new Date(), new Date(), 'admin', 'Alegra Sync',
          'admin', 'Alegra Sync', invoiceData.c_id_invoice, invoiceData.c_id_cot,
          invoiceData.c_number_invoice, invoiceData.c_total, invoiceData.c_created,
          invoiceData.c_paid, '', invoiceData.c_mail_invoice,
          invoiceData.c_refund, invoiceData.c_status
        ]);
        
        syncedInvoices.push({ ...invoiceData, id: invoiceId });
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Facturas sincronizadas correctamente desde Alegra',
      data: {
        synced: syncedInvoices.length,
        invoices: syncedInvoices
      }
    });

  } catch (error) {
    console.error('Error al sincronizar facturas:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudo sincronizar las facturas'
    }, { status: 500 });
  }
}

async function fetchInvoicesFromAlegra(cotizacionId: string) {
  try {
    const response = await fetch(`${ALEGRA_API_URL}/invoices`, {
      method: 'GET',
      headers: {
        'Authorization': `Basic ${Buffer.from(alegraCredentials()).toString('base64')}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Error fetching invoices from Alegra: ${response.statusText}`);
    }

    const data = await response.json();
    
    const filteredInvoices = data.filter((invoice: any) => {
      const searchText = cotizacionId.toLowerCase();
      const clientName = invoice.client?.name?.toLowerCase() || '';
      const observations = invoice.observations?.toLowerCase() || '';
      const numberTemplate = invoice.numberTemplate?.fullNumber?.toLowerCase() || '';
      
      return clientName.includes(searchText) || 
             observations.includes(searchText) || 
             numberTemplate.includes(searchText);
    });

    return filteredInvoices;
  } catch (error) {
    console.error('Error fetching from Alegra API:', error);
    return [];
  }
}

async function fetchInvoicesFromAlegraByIds(ids: (string | number)[]) {
  const invoices: any[] = [];

  for (const rawId of ids) {
    const id = String(rawId);
    if (!id) continue;

    try {
      const response = await fetch(`${ALEGRA_API_URL}/invoices?id=${encodeURIComponent(id)}`, {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${Buffer.from(alegraCredentials()).toString('base64')}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.error(`Error fetching invoice ${id} from Alegra: ${response.statusText}`);
        continue;
      }

      const data = await response.json();

      if (Array.isArray(data) && data.length > 0) {
        invoices.push(data[0]);
      } else if (data) {
        invoices.push(data);
      }
    } catch (error) {
      console.error(`Error fetching invoice ${id} from Alegra:`, error);
    }
  }

  return invoices;
}

function alegraCredentials() {
  return `${process.env.NEXT_PUBLIC_ALEGRA_APP_API_USER}:${ALEGRA_API_TOKEN}`;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotizacionId } = await params;
    const pool = await getDbPool();

    const query = `
      SELECT 
        id,
        c_number_invoice as numero,
        c_total as total,
        c_created as creado,
        c_paid as cobrado,
        c_status as estado,
        c_refund as reembolsado,
        c_voided as anulado,
        c_mail_invoice as correoEnviaFactura,
        c_id_invoice,
        dateCreated
      FROM app_fd_advance_invoice 
      WHERE c_id_cot = ? 
      ORDER BY dateCreated DESC
    `;

    const [rows] = await pool.execute(query, [cotizacionId]);
    const invoices = rows as any[];

    return NextResponse.json({
      success: true,
      data: invoices
    });

  } catch (error) {
    console.error('Error al obtener facturas:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudieron obtener las facturas'
    }, { status: 500 });
  }
}
