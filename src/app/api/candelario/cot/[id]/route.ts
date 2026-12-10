import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: cotizacionId } = await params;
    
    const mockCotizacionData = {
      success: true,
      data: {
        servicio: {
          c_total_final: '1000000',
          c_descuento: '100000',
          c_iva: '190000',
          c_subtotal: '840000'
        },
        cotizacion: {
          id: cotizacionId,
          fecha: new Date().toISOString().split('T')[0],
          estado: 'confirmada'
        }
      }
    };

    return NextResponse.json(mockCotizacionData);

  } catch (error) {
    console.error('Error al obtener cotización:', error);
    return NextResponse.json({
      error: 'Error interno del servidor',
      message: 'No se pudo obtener la cotización'
    }, { status: 500 });
  }
}
