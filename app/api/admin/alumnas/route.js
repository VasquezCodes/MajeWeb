import { adminDb, adminAuth } from '@/lib/firebaseAdmin';
import { requireAdmin } from '@/lib/requireAdmin';
import { PROGRAMAS } from '@/lib/alumnas/programas';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(req) {
  const rechazo = await requireAdmin(req);
  if (rechazo) return rechazo;

  const [lista, docs] = await Promise.all([
    adminDb.collection('enrollments').get(),
    adminDb.getAll(...Object.keys(PROGRAMAS).map(id => adminDb.collection('programs').doc(id))),
  ]);
  const alumnas = new Map();
  for (const doc of lista.docs) {
    const { uid, programId, expiresAt, startsAt, materials } = doc.data();
    if (!uid || doc.id !== `${uid}_${programId}` || !Object.hasOwn(PROGRAMAS, programId)) continue;
    if (!alumnas.has(uid)) alumnas.set(uid, { uid, programas: [] });
    alumnas.get(uid).programas.push({
      id: programId, title: PROGRAMAS[programId].title, materials: materials ?? [],
      inicio: startsAt?.toMillis() ?? null, fin: expiresAt.toMillis(),
    });
  }
  const ids = [...alumnas.keys()];
  for (let i = 0; i < ids.length; i += 100) {
    const { users } = await adminAuth.getUsers(ids.slice(i, i + 100).map(uid => ({ uid })));
    for (const { uid, displayName, email } of users) {
      Object.assign(alumnas.get(uid), { nombre: displayName || 'Alumna', email });
    }
  }
  return Response.json({
    alumnas: [...alumnas.values()].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es')),
    programas: docs.filter(doc => doc.exists).map(doc => ({
      id: doc.id, title: doc.data().title, materials: doc.data().materials ?? [],
    })),
    ahora: Date.now(),
  }, { headers });
}
