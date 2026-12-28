import { requireAdmin } from '@/lib/requireAdmin';
import { atenderConversacion } from '@/lib/alumnas/conversacionesServidor';
import { adminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';

async function atender(req) {
  const rechazo = await requireAdmin(req);
  if (rechazo) return rechazo;
  return atenderConversacion(req, { db: adminDb, admin: true });
}

export { atender as GET, atender as POST, atender as DELETE };
