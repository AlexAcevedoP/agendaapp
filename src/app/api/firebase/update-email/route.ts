import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuth } from '../../../../../lib/firebase-admin';

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(req: NextRequest) {
  try {
    const adminAuth = getAdminAuth();
    const { uid, newEmail, link = true } = await req.json().catch(() => ({}));

    if (!uid || !newEmail) {
      return NextResponse.json({ error: 'Faltan parámetros: uid y newEmail' }, { status: 400 });
    }
    if (!isValidEmail(newEmail)) {
      return NextResponse.json({ error: 'Correo inválido' }, { status: 400 });
    }

    try {
      const existing = await adminAuth.getUserByEmail(newEmail);
      if (existing && existing.uid !== uid) {
        if (link) {
          return NextResponse.json({
            ok: true,
            linked: true,
            message: 'El correo ya existe. Vincular con el usuario existente.',
            existingUid: existing.uid,
            email: newEmail,
          });
        }
        return NextResponse.json({ error: 'El correo ya está en uso en Firebase Auth' }, { status: 409 });
      }
    } catch (e: any) {
      if (e?.code && e.code !== 'auth/user-not-found') {
        return NextResponse.json({ error: 'Error validando el correo en Firebase', details: e.message }, { status: 500 });
      }
    }

    try {
      await adminAuth.updateUser(uid, { email: newEmail });
    } catch (e: any) {
      if (e?.code === 'auth/email-already-exists') {
        if (link) {
          const existing = await adminAuth.getUserByEmail(newEmail).catch(() => null);
          return NextResponse.json({
            ok: true,
            linked: true,
            message: 'El correo ya existe. Vincular con el usuario existente.',
            existingUid: existing?.uid,
            email: newEmail,
          });
        }
        return NextResponse.json({ error: 'El correo ya está en uso en Firebase Auth' }, { status: 409 });
      }
      return NextResponse.json({ error: 'Error actualizando correo en Firebase', details: e?.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, uid, email: newEmail });
  } catch (error: any) {
    return NextResponse.json({ error: 'Error actualizando correo en Firebase', details: error?.message }, { status: 500 });
  }
}

