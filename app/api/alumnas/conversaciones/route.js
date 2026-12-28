import { uidDeSesion } from '@/lib/alumnas/servidor';
import { atenderConversacion } from '@/lib/alumnas/conversacionesServidor';
import { adminAuth, adminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';

async function atender(req) {
  const uid = await uidDeSesion();
  return atenderConversacion(req, { db: adminDb, auth: adminAuth, uid });
}

export { atender as GET, atender as POST, atender as DELETE };
