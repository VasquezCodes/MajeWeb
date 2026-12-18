'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminAuth } from '@/lib/firebaseAdmin';
import { COOKIE_SESION, uidDeSesion } from '@/lib/alumnas/servidor';

export async function cerrarSesion() {
  const uid = await uidDeSesion();
  // Revocar invalida también las sesiones abiertas en otros dispositivos
  if (uid) await adminAuth.revokeRefreshTokens(uid);
  (await cookies()).delete(COOKIE_SESION);
  redirect('/alumnas/login');
}
