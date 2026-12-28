// Acceso a datos de la plataforma de alumnas. Solo servidor: usa Firebase Admin.
import { hoyEnOrlando as diaLocal } from '../presencial.js';
import { visiblePara } from './acceso.js';
import { fechaValida } from './materiales.js';
import { cookies } from 'next/headers';
import { getStorage } from 'firebase-admin/storage';
import { adminAuth, adminDb } from '../firebaseAdmin.js';

export const COOKIE_SESION = 'sesion_alumna';
export const DURACION_SESION_MS = 5 * 24 * 60 * 60 * 1000;

export async function sesionAlumna() {
  const valor = (await cookies()).get(COOKIE_SESION)?.value;
  if (!valor) return null;
  try {
    const { uid, name, email } = await adminAuth.verifySessionCookie(valor, true);
    return { uid, name, email };
  } catch {
    return null;
  }
}

export async function uidDeSesion() {
  return (await sesionAlumna())?.uid || null;
}

// El id de la matrícula incluye el uid de la sesión: una alumna nunca puede leer la de otra.
export async function leerMatricula(uid, programId) {
  const doc = await adminDb.collection('enrollments').doc(`${uid}_${programId}`).get();
  if (!doc.exists || doc.data().uid !== uid || doc.data().programId !== programId) return null;
  return { startsAt: doc.data().startsAt?.toDate(), expiresAt: doc.data().expiresAt.toDate(), materials: doc.data().materials ?? [] };
}

export async function leerPrograma(programId) {
  const doc = await adminDb.collection('programs').doc(programId).get();
  return doc.exists ? { id: doc.id, ...doc.data() } : null;
}

export async function programasDeAlumna(uid) {
  const matriculas = await adminDb.collection('enrollments').where('uid', '==', uid).get();
  const ahora = new Date();
  const filas = matriculas.docs.filter(m => m.id === `${uid}_${m.data().programId}` && !(m.data().startsAt?.toDate() > ahora));
  if (!filas.length) return [];
  const programas = await adminDb.getAll(...filas.map(m => adminDb.collection('programs').doc(m.data().programId)));
  return filas.map((m, i) => {
    const { programId, expiresAt, materials, completados, startsAt } = m.data();
    const programa = programas[i].data();
    const vigente = visiblePara({ expiresAt: expiresAt.toDate() }, ahora);
    return {
      id: programId,
      title: programa?.title ?? 'Programa',
      materials: vigente ? [...(programa?.materials ?? []), ...(materials ?? [])] : [],
      completados: vigente ? completados ?? [] : [],
      orderIds: vigente ? m.data().orderIds ?? [] : [],
      startsAt: startsAt?.toDate(),
      expiresAt: expiresAt.toDate(),
    };
  }).sort((a, b) => b.expiresAt - a.expiresAt);
}

export { diaLocal };

export async function agendaDeAlumna(programas) {
  const fechas = programas.map(p => ({ dia: diaLocal(p.expiresAt), titulo: p.title, tipo: 'Fin de acceso' }));
  for (const programa of programas) {
    for (const m of programa.materials) {
      if (m.tipo === 'vivo' && fechaValida(m.dia)) fechas.push({ dia: m.dia, titulo: m.title, tipo: 'Clase en vivo' });
    }
  }
  const ids = [...new Set(programas.flatMap(p => p.orderIds))];
  for (let i = 0; i < ids.length; i += 30) {
    const reservas = await adminDb.collection('bookings').where('orderId', 'in', ids.slice(i, i + 30))
      .select('orderId', 'serviceId', 'bookingDate', 'status').get();
    for (const reserva of reservas.docs) {
      const { serviceId, orderId, bookingDate, status } = reserva.data();
      const p = programas.find(p => p.id === serviceId && p.orderIds.includes(orderId));
      if (p && status === 'paid' && fechaValida(bookingDate)) {
        fechas.push({ dia: bookingDate, titulo: p.title, tipo: 'Clase presencial' });
      }
    }
  }
  return fechas.sort((a, b) => a.dia.localeCompare(b.dia));
}

export async function urlFirmadaMaterial(path) {
  const archivo = getStorage().bucket(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET).file(path);
  const [url] = await archivo.getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + 5 * 60 * 1000 });
  return url;
}
