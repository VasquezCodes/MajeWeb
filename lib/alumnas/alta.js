// Solo servidor. Las transferencias verificadas y los pagos de Stripe usan la misma matrícula.
import { Resend } from 'resend';
import { adminAuth, adminDb } from '../firebaseAdmin.js';
import { compradorStripe, programasPagados } from '../pagos.mjs';
import { PROGRAMAS } from './programas.js';
import { registrarMatriculas } from '../pagos-alta.mjs';

const EMAIL_FROM = process.env.EMAIL_FROM || 'Maje Nail Spa <onboarding@resend.dev>';
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const login = new URL('/alumnas/login', process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').href;
const escapar = (valor) => String(valor).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);

async function buscarOCrear(email, nombre) {
  try {
    return { usuaria: await adminAuth.getUserByEmail(email), nueva: false };
  } catch (err) {
    if (err.code !== 'auth/user-not-found') throw err;
  }
  try {
    const usuaria = await adminAuth.createUser({ email, displayName: nombre || undefined });
    return { usuaria, nueva: true };
  } catch (err) {
    if (err.code !== 'auth/email-already-exists') throw err;
    // Dos notificaciones simultáneas pueden haber buscado la misma cuenta antes de crearla.
    return { usuaria: await adminAuth.getUserByEmail(email), nueva: false };
  }
}

async function matricular({ email, nombre, programIds, orderId }) {
  if (typeof orderId !== 'string' || !/^[\w.:-]{1,180}$/.test(orderId) || /^\.{1,2}$/.test(orderId)) {
    throw new Error('Falta un identificador de pago válido.');
  }
  if (!programIds.length || programIds.some(id => typeof id !== 'string' || !/^[\w-]+$/.test(id))) return null;
  const programas = await adminDb.getAll(...programIds.map(id => adminDb.collection('programs').doc(id)));
  if (programas.some(p => !p.exists)) return null;
  const cursos = programas.map(p => {
    const datos = p.data();
    const dias = Object.hasOwn(PROGRAMAS, p.id) ? PROGRAMAS[p.id].accessDays : datos.accessDays;
    if (!Number.isSafeInteger(dias) || dias < 1 || !datos.title) throw new Error('Revisa la configuración del programa.');
    return { id: p.id, titulo: datos.title, dias };
  });

  if (typeof email !== 'string' || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email.trim())) {
    throw new Error('La orden no tiene un correo válido para el aula.');
  }
  email = email.trim().toLowerCase();
  const { usuaria, nueva } = await buscarOCrear(email, nombre);
  if (usuaria.disabled) throw new Error('Revisa la cuenta deshabilitada de la alumna.');

  const { pendiente, recibo } = await registrarMatriculas({
    db: adminDb, uid: usuaria.uid, cursos, orderId,
    elegirClave: nueva || (!usuaria.metadata?.lastSignInTime && !usuaria.providerData?.length),
    reservarEnvio: Boolean(resend),
  });
  if (!pendiente) return { nueva: false, enlace: null, correoEnviado: true };
  if (pendiente.enCurso) return { nueva, enlace: null, enCurso: true };
  try {
    const enlace = pendiente.elegirClave && (resend || nueva)
      ? await adminAuth.generatePasswordResetLink(email, { url: login }) : null;
    if (!resend) return { nueva, enlace, correoEnviado: false };
    await enviarBienvenida({ email, nombre, enlace, cursos, orderId });
    await recibo.update({ enviado: true, enviandoHasta: 0 });
    return { nueva, enlace, correoEnviado: true };
  } catch (err) {
    await recibo.update({ enviandoHasta: 0 });
    throw err;
  }
}

async function enviarBienvenida({ email, nombre, enlace, cursos, orderId }) {
  const { error } = await resend.emails.send({
    from: EMAIL_FROM,
    to: email,
    subject: 'Tu acceso al aula de Maje Nails Academy',
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
      <h2>¡Hola${nombre ? ', ' + escapar(nombre) : ''}!</h2>
      <p>Ya puedes entrar al aula. Estos son los días de acceso que agregamos a tu cuenta.</p>
      <ul>${cursos.map(c => `<li>${escapar(c.titulo)} · ${c.dias} días</li>`).join('')}</ul>
      ${enlace ? `<p>Para comenzar, elige tu contraseña y luego entra con este correo.</p>
        <p><a href="${escapar(enlace)}">Elegir mi contraseña</a></p>`
        : '<p>Ingresa con este correo y tu contraseña habitual.</p>'}
      <p><a href="${escapar(login)}">Entrar al aula</a></p>
      <p>Si necesitas otro enlace, usa «Olvidé mi contraseña» en la pantalla de ingreso.</p>
    </div>`,
  }, { idempotencyKey: `aula-${orderId}-${cursos[0].id}` });
  if (error) throw new Error('No se pudo enviar el correo de acceso.');
}

export async function concederAcceso({ email, nombre, programId, orderId }) {
  return matricular({ email, nombre, programIds: [programId], orderId });
}

export async function concederAccesosDeCompra({ session }) {
  const programIds = programasPagados(session);
  if (!programIds.length) return null;
  const { email, name } = compradorStripe(session);
  const alta = await matricular({ email, nombre: name, programIds, orderId: session.id });
  if (!alta) throw new Error('Falta preparar uno de los programas cobrados.');
  return alta;
}
