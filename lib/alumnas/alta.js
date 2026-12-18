// Alta de una alumna en la plataforma tras una compra. La usan el webhook de Stripe y scripts/alta-alumna.mjs.
import { FieldValue } from 'firebase-admin/firestore';
import { Resend } from 'resend';
import { adminAuth, adminDb } from '../firebaseAdmin.js';
import { nuevoVencimiento } from './acceso.js';

const EMAIL_FROM = process.env.EMAIL_FROM || 'Maje Nail Spa <onboarding@resend.dev>';
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// Decisión pendiente de Roberto: si una compra pagada solo con la reserva del 30% da acceso a la plataforma.
// Con false, el acceso solo se da con el pago completo.
const ACCESO_CON_RESERVA = true;

// Devuelve null si el producto no es un programa de la plataforma.
// Si la alumna es nueva, devuelve el enlace para elegir contraseña (ya enviado por correo si hay Resend).
export async function concederAcceso({ email, nombre, programId, orderId }) {
  const programa = await adminDb.collection('programs').doc(programId).get();
  if (!programa.exists) return null;

  let usuaria;
  let nueva = false;
  try {
    usuaria = await adminAuth.getUserByEmail(email);
  } catch (err) {
    if (err.code !== 'auth/user-not-found') throw err;
    usuaria = await adminAuth.createUser({ email, displayName: nombre || undefined });
    nueva = true;
  }

  const ref = adminDb.collection('enrollments').doc(`${usuaria.uid}_${programId}`);
  await adminDb.runTransaction(async (tx) => {
    const actual = await tx.get(ref);
    if (actual.data()?.orderIds?.includes(orderId)) return; // reintento de la misma compra
    const ahora = new Date();
    tx.set(ref, {
      uid: usuaria.uid,
      programId,
      startsAt: actual.data()?.startsAt ?? ahora,
      expiresAt: nuevoVencimiento(actual.data()?.expiresAt?.toDate() ?? null, ahora, programa.data().accessDays),
      orderIds: FieldValue.arrayUnion(orderId),
    });
  });

  if (!nueva) return { nueva, enlace: null };

  const enlace = await adminAuth.generatePasswordResetLink(email, {
    url: `${process.env.NEXT_PUBLIC_BASE_URL}/alumnas/login`,
  });
  if (resend) {
    await resend.emails.send({
      from: EMAIL_FROM,
      to: email,
      subject: 'Tu acceso a la plataforma de alumnas',
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <h2>¡Hola${nombre ? ', ' + nombre : ''}!</h2>
        <p>Ya tienes acceso a <strong>${programa.data().title}</strong> en la plataforma de alumnas.</p>
        <p>Para entrar, elige tu contraseña aquí:</p>
        <p><a href="${enlace}" style="display:inline-block;background:#000;color:#fff;padding:12px 24px;text-decoration:none">Elegir mi contraseña</a></p>
        <p>Después entra con tu email y esa contraseña.</p>
      </div>`,
    });
  }
  return { nueva, enlace };
}

// Concede los programas de una compra de Stripe: `program_id` de la metadata o los `course_ids` del carrito.
// Un fallo no bloquea el resto del webhook (reservas y correos); se repite con scripts/alta-alumna.mjs.
export async function concederAccesosDeCompra({ metadata, email, nombre, orderId }) {
  if (metadata?.payment_type === 'reservation' && !ACCESO_CON_RESERVA) return;
  const programIds = new Set([metadata?.program_id, ...(metadata?.course_ids?.split(',') ?? [])].filter(Boolean));
  for (const programId of programIds) {
    try {
      await concederAcceso({ email, nombre, programId, orderId });
    } catch (err) {
      console.error(`❌ Acceso no concedido (orden ${orderId}, programa ${programId}):`, err);
    }
  }
}
