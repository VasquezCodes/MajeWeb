import { mismoOrigen } from '@/lib/alumnas/origen';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebaseAdmin';
import { uidDeSesion } from '@/lib/alumnas/servidor';
import { PRACTICA } from '@/lib/alumnas/practica';

export async function POST(req) {
  if (!mismoOrigen(req)) return new Response(null, { status: 403 });
  const uid = await uidDeSesion();
  if (!uid) return Response.json({ error: 'Inicia sesión de nuevo.' }, { status: 401 });
  if (!req.headers.get('content-type')?.startsWith('application/json')) return new Response(null, { status: 415 });
  const { programa, paso, hecho } = await req.json().catch(() => null) ?? {};
  if (typeof programa !== 'string' || !Object.hasOwn(PRACTICA, programa) || typeof hecho !== 'boolean' ||
      !PRACTICA[programa].some(([clave]) => clave === paso)) {
    return Response.json({ error: 'Paso no válido.' }, { status: 400 });
  }
  const ref = adminDb.collection('enrollments').doc(`${uid}_${programa}`);
  return adminDb.runTransaction(async tx => {
    const datos = (await tx.get(ref)).data();
    if (datos?.uid !== uid || datos.programId !== programa || datos.startsAt?.toMillis() > Date.now() ||
        !(datos.expiresAt?.toMillis() > Date.now())) {
      return Response.json({ error: 'El programa ya no está activo.' }, { status: 403 });
    }
    tx.update(ref, { completados: hecho ? FieldValue.arrayUnion(paso) : FieldValue.arrayRemove(paso) });
    return Response.json({ ok: true });
  });
}
