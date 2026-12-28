// Para una transferencia verificada, usa siempre el mismo identificador de orden.
// Para recuperar un pago de Stripe, la sesión determina la cuenta y los cursos.
import { concederAcceso, concederAccesosDeCompra } from '../lib/alumnas/alta.js';
import { adminDb } from '../lib/firebaseAdmin.js';
import { PROGRAMAS } from '../lib/alumnas/programas.js';
import { completarAlta } from '../lib/pagos-stripe.mjs';

async function ejecutar() {
  const [email, programId, orderId, nombre = ''] = process.argv.slice(2);
  if (email === '--stripe' && /^cs_[a-zA-Z0-9_]+$/.test(programId || '')) {
    const { default: stripe } = await import('../lib/stripe.js');
    const session = await stripe.checkout.sessions.retrieve(programId);
    const orden = adminDb.collection('orders').doc(session.id);
    const doc = await orden.get();
    if (!doc.exists) throw new Error('No existe la orden. Reenvía el evento de Stripe.');
    return completarAlta({ ref: orden, datos: doc.data(), session, conceder: concederAccesosDeCompra });
  }
  if (!email || !Object.hasOwn(PROGRAMAS, programId) || !orderId || orderId.startsWith('cs_')) {
    throw new Error('Uso: node --env-file=.env scripts/alta-alumna.mjs <email> <programId> <orden-de-transferencia> ["Nombre"] o --stripe <cs_id>');
  }
  return concederAcceso({ email, nombre, programId, orderId });
}

try {
  const resultado = await ejecutar();
  if (!resultado) throw new Error('El programa no está disponible en Firestore.');
  console.log(resultado.enCurso ? 'La matrícula está registrada y el correo se está procesando.' : resultado.correoEnviado
    ? 'Matrícula registrada y correo de acceso procesado.'
    : 'Matrícula registrada, correo pendiente. Configura Resend y repite la misma orden o indica a la alumna que use «Olvidé mi contraseña».');
} catch (err) {
  console.error('No se completó el alta.', err.code || err.message);
  process.exitCode = 1;
} finally {
  await adminDb?.terminate();
}
