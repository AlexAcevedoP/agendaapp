import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const SISTEVOT_CREATE_USER_URL = 'https://app.sistevot.com/api/admin/user/public';

export async function POST(req: NextRequest) {
  const { email, password, name } = await req.json().catch(() => ({}));
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return NextResponse.json({ error: 'Correo y contraseña son obligatorios' }, { status: 400 });
  }

  try {
    const sRes = await fetch(SISTEVOT_CREATE_USER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password, name: typeof name === 'string' ? name.trim() : '' }),
      signal: AbortSignal.timeout(20000),
    });
    const text = await sRes.text();
    let data: any = {};
    try { data = text ? JSON.parse(text) : {}; } catch { }

    if (!sRes.ok) {
      console.error('Error de Sistevot (create-user):', { status: sRes.status, body: text.slice(0, 500) });
      return NextResponse.json(
        { error: data?.message || `Sistevot respondió ${sRes.status}` },
        { status: sRes.status >= 500 ? 502 : sRes.status }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    const timeout = e?.name === 'TimeoutError' || e?.name === 'AbortError';
    console.error('Error llamando a Sistevot (create-user):', e?.message);
    return NextResponse.json(
      { error: timeout ? 'Sistevot no respondió a tiempo' : `No fue posible conectar con Sistevot: ${e?.message || 'error de red'}` },
      { status: 502 }
    );
  }
}
