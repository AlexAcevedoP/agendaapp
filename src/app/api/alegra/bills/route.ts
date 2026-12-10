import { NextRequest, NextResponse } from "next/server";

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const start = searchParams.get('start');
    const end = searchParams.get('end');

    const alegraUser = process.env.NEXT_PUBLIC_ALEGRA_APP_API_USER;
    const alegraToken = process.env.NEXT_PUBLIC_ALEGRA_APP_API_TOKEN;

    if (!alegraUser || !alegraToken) {
      return NextResponse.json(
        { error: "Credenciales de Alegra no configuradas" },
        { status: 500 }
      );
    }

    const authString = `${alegraUser}:${alegraToken}`;
    const authToken = Buffer.from(authString).toString('base64');

    let url = 'https://api.alegra.com/api/v1/bills';
    const params = new URLSearchParams();
    
    if (start) params.append('start', start);
    if (end) params.append('end', end);
    params.append('metadata', 'true');
    
    if (params.toString()) {
      url += `?${params.toString()}`;
    }

    const alegraResponse = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${authToken}`
      }
    });

    if (!alegraResponse.ok) {
      const errorData = await alegraResponse.json().catch(() => ({}));
      console.error('Error de Alegra API (bills):', errorData);
      return NextResponse.json(
        { 
          error: "Error al consultar documentos soporte de Alegra", 
          details: errorData 
        },
        { status: alegraResponse.status }
      );
    }

    const bills = await alegraResponse.json();

    return NextResponse.json({
      success: true,
      data: bills
    });

  } catch (e: any) {
    console.error('Error en /api/alegra/bills:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
