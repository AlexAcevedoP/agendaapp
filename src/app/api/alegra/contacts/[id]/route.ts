import { NextRequest, NextResponse } from "next/server";

export const runtime = 'nodejs';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id || !/^\d+$/.test(id)) {
    return NextResponse.json({ error: "ID de Alegra inválido" }, { status: 400 });
  }

  const alegraUser = process.env.NEXT_PUBLIC_ALEGRA_APP_API_USER;
  const alegraToken = process.env.NEXT_PUBLIC_ALEGRA_APP_API_TOKEN;
  if (!alegraUser || !alegraToken) {
    return NextResponse.json({ error: "Credenciales de Alegra no configuradas" }, { status: 500 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }

  const update: Record<string, string> = {};
  if (typeof body?.email === 'string') update.email = body.email.trim();
  if (typeof body?.phonePrimary === 'string') update.phonePrimary = body.phonePrimary.trim();
  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "No hay campos para actualizar" }, { status: 400 });
  }

  const baseUrl = (process.env.NEXT_PUBLIC_ALEGRA_APP_API_URL || 'https://api.alegra.com/api/v1/contacts').replace(/\/+$/, '');
  const authToken = Buffer.from(`${alegraUser}:${alegraToken}`).toString('base64');

  try {
    const alegraResponse = await fetch(`${baseUrl}/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Basic ${authToken}`,
      },
      body: JSON.stringify(update),
    });

    if (!alegraResponse.ok) {
      const errorData = await alegraResponse.json().catch(() => ({}));
      console.error('Error de Alegra API (contacts PUT):', errorData);
      return NextResponse.json(
        { error: errorData?.message || "Error al actualizar el contacto en Alegra" },
        { status: alegraResponse.status }
      );
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error('Error en /api/alegra/contacts/[id]:', e);
    return NextResponse.json({ error: e?.message || "Error al actualizar el contacto en Alegra" }, { status: 500 });
  }
}
