// Acceso a datos de la plataforma de alumnas. Solo servidor: usa Firebase Admin.
import { cookies } from 'next/headers';
import { getStorage } from 'firebase-admin/storage';
import { adminAuth, adminDb } from '../firebaseAdmin.js';

export const COOKIE_SESION = 'sesion_alumna';
export const DURACION_SESION_MS = 5 * 24 * 60 * 60 * 1000;

export async function uidDeSesion() {
  const valor = (await cookies()).get(COOKIE_SESION)?.value;
  if (!valor) return null;
  try {
    return (await adminAuth.verifySessionCookie(valor, true)).uid;
  } catch {
    return null;
  }
}

// El id de la matrícula incluye el uid de la sesión: una alumna nunca puede leer la de otra.
export async function leerMatricula(uid, programId) {
  const doc = await adminDb.collection('enrollments').doc(`${uid}_${programId}`).get();
  return doc.exists ? { expiresAt: doc.data().expiresAt.toDate() } : null;
}

export async function leerPrograma(programId) {
  const doc = await adminDb.collection('programs').doc(programId).get();
  return doc.exists ? { id: doc.id, ...doc.data() } : null;
}

export async function programasDeAlumna(uid) {
  const matriculas = await adminDb.collection('enrollments').where('uid', '==', uid).get();
  if (matriculas.empty) return [];
  const programas = await adminDb.getAll(
    ...matriculas.docs.map((m) => adminDb.collection('programs').doc(m.data().programId))
  );
  return matriculas.docs
    .map((m, i) => ({
      id: m.data().programId,
      title: programas[i].data()?.title ?? 'Programa',
      materials: programas[i].data()?.materials ?? [],
      expiresAt: m.data().expiresAt.toDate(),
    }))
    .sort((a, b) => b.expiresAt - a.expiresAt);
}

export async function urlFirmadaMaterial(path) {
  const archivo = getStorage().bucket(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET).file(path);
  const [url] = await archivo.getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + 5 * 60 * 1000 });
  return url;
}
