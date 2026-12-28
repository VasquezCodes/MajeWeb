// lib/requireAdmin.js
import { NextResponse } from 'next/server';
import { adminAuth } from '@/lib/firebaseAdmin';

// Devuelve la respuesta de rechazo si quien llama no es administradora, o null si puede seguir.
// La administradora es una usuaria de Firebase Auth con el custom claim `admin: true`
// (se da de alta con scripts/set-admin.mjs).
export async function requireAdmin(req) {
  if (!adminAuth) {
    return NextResponse.json({ error: 'Firebase Admin no está configurado' }, { status: 500 });
  }

  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) {
    return NextResponse.json({ error: 'Sesión requerida' }, { status: 401 });
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token, true);
  } catch {
    return NextResponse.json({ error: 'Sesión no válida' }, { status: 401 });
  }

  if (decoded.admin !== true) {
    return NextResponse.json({ error: 'Esta cuenta no tiene permiso de administradora' }, { status: 403 });
  }

  return null;
}
