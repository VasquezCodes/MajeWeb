import { adminDb } from '@/lib/firebaseAdmin';
import { requireAdmin } from '@/lib/requireAdmin';
import { PROGRAMAS } from '@/lib/alumnas/programas';
import { MAX_PDF, TAMANO_PARTE, reproductor, enlaceVivo, fechaValida } from '@/lib/alumnas/materiales';

function error(mensaje, status = 400) {
  return Response.json({ error: mensaje }, { status });
}

async function editar(req) {
  const rechazo = await requireAdmin(req);
  if (rechazo) return rechazo;
  if (Number(req.headers.get('content-length')) > MAX_PDF + 20000) return error('El PDF supera los 4 MB.', 413);
  const borrar = req.method === 'DELETE';
  const datos = borrar ? new URL(req.url).searchParams : await req.formData().catch(() => null);
  const programa = datos?.get('programa');
  const uid = datos?.get('alumna');
  if (!Object.hasOwn(PROGRAMAS, programa) || (uid && !/^[\w-]{1,128}$/.test(uid))) return error('Destino no válido.');
  const ref = uid ? adminDb.collection('enrollments').doc(`${uid}_${programa}`) : adminDb.collection('programs').doc(programa);
  const id = borrar ? datos.get('id') : ref.collection('archivos').doc().id;
  if (!/^[a-zA-Z0-9]{20}$/.test(id || '')) return error('Recurso no válido.');

  const partes = [];
  let recurso;
  if (!borrar) {
    const title = String(datos.get('titulo') || '').trim();
    if (!title || title.length > 100) return error('Escribe un título de hasta 100 caracteres.');
    const tipo = datos.get('tipo');
    if (tipo === 'vivo') {
      const url = enlaceVivo(datos.get('enlace'));
      const dia = datos.get('fecha');
      if (!url || !fechaValida(dia)) return error('Usa una fecha válida y un enlace de Google Meet o Zoom.');
      recurso = { id, title, tipo, url, dia };
    } else if (tipo === 'video') {
      const url = reproductor(datos.get('enlace'));
      if (!url) return error('Usa un enlace de video de Google Drive, Vimeo o YouTube.');
      recurso = { id, title, tipo, url };
    } else if (tipo === 'pdf') {
      const pdf = datos.get('archivo');
      if (!pdf?.size || pdf.size > MAX_PDF || pdf.type !== 'application/pdf') return error('Elige un PDF de hasta 4 MB.');
      const buffer = Buffer.from(await pdf.arrayBuffer());
      if (!buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) return error('El archivo no es un PDF.');
      // No cargar el contenido del PDF en cada visita al aula. Cada documento queda por debajo de 1 MiB.
      for (let i = 0; i < buffer.length; i += TAMANO_PARTE) partes.push(buffer.subarray(i, i + TAMANO_PARTE));
      recurso = { id, title, tipo, partes: partes.length, path: `aula/${id}` };
    } else return error('Formato no admitido.');
  }

  return adminDb.runTransaction(async tx => {
    const doc = await tx.get(ref);
    if (!doc.exists || (uid && (doc.data().uid !== uid || doc.data().programId !== programa))) {
      return error('No encontramos este programa o matrícula.', 404);
    }
    const materiales = doc.data().materials ?? [];
    const parte = i => ref.collection('archivos').doc(`${id}_${i}`);
    if (borrar) {
      const anterior = materiales.find(m => m.id === id);
      if (!anterior) return error('No encontramos el recurso.', 404);
      for (let i = 0; i < (anterior.partes || 0); i++) tx.delete(parte(i));
      tx.update(ref, { materials: materiales.filter(m => m.id !== id) });
    } else {
      if (uid && doc.data().expiresAt.toMillis() <= Date.now()) return error('El acceso de la alumna venció.');
      if (materiales.length >= 100) return error('Este espacio alcanzó el límite de 100 recursos.');
      partes.forEach((bytes, i) => tx.create(parte(i), { bytes }));
      tx.update(ref, { materials: [...materiales, recurso] });
    }
    return Response.json({ ok: true });
  });
}

export const POST = editar;
export const DELETE = editar;
