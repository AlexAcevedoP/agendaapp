import { NextRequest, NextResponse } from 'next/server';
import { getSistevotAdminAuth } from '../../../../../lib/firebase-admin';

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(req: NextRequest) {
  const { email: rawEmail, password } = await req.json().catch(() => ({}));
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (!email || !isValidEmail(email)) {
    return NextResponse.json({ error: 'Correo inválido' }, { status: 400 });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return NextResponse.json({ error: 'La contraseña debe tener al menos 6 caracteres' }, { status: 400 });
  }

  let adminAuth;
  try {
    adminAuth = getSistevotAdminAuth();
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Firebase Admin no está configurado' }, { status: 500 });
  }

  try {
    const user = await adminAuth.createUser({ email, password });
    return NextResponse.json({ ok: true, uid: user.uid, yaExistia: false });
  } catch (e: any) {
    if (e?.code === 'auth/email-already-exists') {
      const existing = await adminAuth.getUserByEmail(email).catch(() => null);
      return NextResponse.json({ ok: true, uid: existing?.uid ?? null, yaExistia: true });
    }
    if (e?.code === 'auth/invalid-password' || e?.code === 'auth/invalid-email') {
      return NextResponse.json({ error: e?.message || 'Datos de acceso inválidos' }, { status: 400 });
    }
    console.error('Error creando usuario en Firebase Auth:', { code: e?.code, message: e?.message });
    return NextResponse.json({ error: 'Error creando usuario en Prestadores', details: e?.message }, { status: 500 });
  }
}
