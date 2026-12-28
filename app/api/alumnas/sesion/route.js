// Cambia el token de Firebase Auth del navegador por una cookie de sesión httpOnly.
import { mismoOrigen } from '@/lib/alumnas/origen';
import { NextResponse } from 'next/server';
import { adminAuth } from '@/lib/firebaseAdmin';
import { COOKIE_SESION, DURACION_SESION_MS } from '@/lib/alumnas/servidor';

export async function POST(req) {
  if (!mismoOrigen(req)) return new Response(null, { status: 403 });
  if (!req.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 415 });
  const { idToken } = await req.json().catch(() => null) ?? {};
  if (typeof idToken !== 'string') {
    return NextResponse.json({ error: 'Falta el token' }, { status: 400 });
  }

  const sesion = await crearSesion(idToken);
  if (!sesion) return NextResponse.json({ error: 'No se pudo iniciar sesión' }, { status: 401 });

  const res = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  res.cookies.set(COOKIE_SESION, sesion, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DURACION_SESION_MS / 1000,
  });
  return res;
}

async function crearSesion(idToken) {
  try {
    const { auth_time } = await adminAuth.verifyIdToken(idToken, true);
    // Solo se acepta un login de hace menos de 5 minutos, como recomienda Firebase
    if (Date.now() / 1000 - auth_time > 5 * 60) return null;
    return await adminAuth.createSessionCookie(idToken, { expiresIn: DURACION_SESION_MS });
  } catch {
    return null;
  }
}
