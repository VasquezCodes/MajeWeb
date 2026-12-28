import { nuevoVencimiento } from './alumnas/acceso.js';

export async function registrarMatriculas({ db, uid, cursos, orderId, elegirClave, reservarEnvio = false }) {
  const refs = cursos.map(c => db.collection('enrollments').doc(`${uid}_${c.id}`));
  // Una sola bienvenida por compra, incluso en paquetes. No se persiste el enlace de contraseña.
  const recibo = refs[0].collection('altas').doc(orderId);
  const pendiente = await db.runTransaction(async tx => {
    const [aviso, ...actuales] = await tx.getAll(recibo, ...refs);
    const ahora = new Date();
    let agregada = false;
    for (const [i, curso] of cursos.entries()) {
      const actual = actuales[i].data();
      if (actual && (actual.uid !== uid || actual.programId !== curso.id)) {
        throw new Error('Matrícula inconsistente.');
      }
      if (actual?.orderIds?.includes(orderId)) continue;
      tx.set(refs[i], {
        uid,
        programId: curso.id,
        startsAt: actual?.startsAt ?? ahora,
        expiresAt: nuevoVencimiento(actual?.expiresAt?.toDate() ?? null, ahora, curso.dias),
        orderIds: [...(actual?.orderIds ?? []), orderId],
      }, { merge: true });
      agregada = true;
    }
    if (aviso.data()?.enviado || (!aviso.exists && !agregada)) return null;
    const estado = aviso.data() ?? { enviado: false, elegirClave };
    // Dos eventos pueden llegar juntos. Solo uno genera la clave. Si el proceso
    // se interrumpe, un reintento posterior puede volver a tomar el envío.
    if (estado.enviandoHasta > ahora.getTime()) return { enCurso: true };
    if (reservarEnvio) estado.enviandoHasta = ahora.getTime() + 120000;
    tx.set(recibo, estado);
    return estado;
  });
  return { pendiente, recibo };
}
