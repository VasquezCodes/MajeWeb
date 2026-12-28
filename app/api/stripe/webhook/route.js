import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import stripe from '@/lib/stripe';
import { adminDb } from '@/lib/firebaseAdmin';
import { concederAccesosDeCompra } from '@/lib/alumnas/alta';
import { procesarPago } from '@/lib/pagos-stripe.mjs';
import { waLink } from '@/lib/whatsapp';

export const runtime = 'nodejs';

const EMAIL_FROM = process.env.EMAIL_FROM || 'Maje Nail Spa <onboarding@resend.dev>';
const OWNER_EMAIL = process.env.OWNER_EMAIL;
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const escapar = valor => String(valor ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const fila = (campo, valor) => `<p><strong>${campo}</strong> · ${escapar(valor) || '—'}</p>`;
const importe = (valor, moneda) => `${(valor / 100).toFixed(2)} ${escapar(moneda.toUpperCase())}`;

function detalle(orden, metadata) {
  const { checkout_type: tipo, items, currency, package_info: paquete, booking_dates: fechas } = orden;
  const conceptos = items.map(item => `<li>${escapar(item.name)} · ${importe(item.amount_total, currency)}</li>`).join('');
  let html = `<ul>${conceptos}</ul>`;
  if (paquete) html += fila(`Paquete ${escapar(paquete.type)}`, `${paquete.discount} % de descuento`);
  if (tipo === 'vip') html += fila('Forma de pago', metadata.cuotas === 'true' ? 'En cuotas' : 'Tarjeta');
  if (orden.booking_review) {
    html += '<p><strong>La fecha está pendiente de coordinación.</strong> Recibimos el pago, pero aún debemos confirmar la disponibilidad.</p>';
  } else if (fechas) {
    html += '<h3>Fechas</h3>';
    for (const curso of orden.cart_summary) {
      const fecha = fechas[curso.id];
      const dia = fecha && new Date(fecha + 'T12:00:00Z').toLocaleDateString('es-US', {
        timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      });
      html += fila(escapar(curso.title), curso.dateText || dia);
    }
  }
  if (orden.payment_type === 'reservation') html += '<p>Este pago corresponde a un anticipo.</p>';
  return html + fila('Monto pagado', importe(orden.amount_total, currency));
}

function instrucciones(orden, grupo) {
  if (orden.checkout_type === 'asesoria_express') {
    return 'Recibimos tus respuestas. Mariajesus te escribirá por WhatsApp para acordar el día y la hora de tu asesoría.';
  }
  if (orden.checkout_type === 'reserva_vip') {
    return 'Recibimos el pago de tu reserva. Mariajesus te escribirá por WhatsApp para coordinar los siguientes pasos.';
  }
  if (orden.program_ids.length) {
    const login = new URL('/alumnas/login', process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').href;
    return `Tu inscripción incluye 60 días de acceso al aula. Recibirás las instrucciones en otro correo.
      Si ya tienes una cuenta, puedes <a href="${escapar(login)}">entrar al aula</a> con este correo y tu contraseña habitual.`;
  }
  if (orden.checkout_type === 'presencial_class' && /^https:\/\/(chat\.)?whatsapp\.com\//i.test(grupo)) {
    return `<a href="${escapar(grupo)}">Unirme al grupo de WhatsApp de la clase</a>`;
  }
  return 'Si tienes preguntas sobre tu pago, escríbenos por WhatsApp.';
}

function datosAsesoria(m) {
  return [fila('Nombre', m.nombre), fila('Correo', m.email), fila('WhatsApp', m.whatsapp),
    fila('País', m.pais), fila('Experiencia', m.experiencia), fila('Dudas', m.dudas)].join('');
}

async function enviar(to, subject, html, clave) {
  if (!to) return;
  try {
    const { error } = await resend.emails.send({
      from: EMAIL_FROM, to, subject,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">${html}</div>`,
    }, { idempotencyKey: clave });
    if (error) throw new Error('Resend rechazó el correo.');
  } catch {
    // La confirmación comercial nunca debe bloquear una matrícula.
    console.error('Revisar correo de confirmación', clave);
  }
}

async function confirmar(orden, metadata, grupo) {
  const { stripe_id: id, buyer: cliente } = orden;
  if (!resend) {
    console.warn('Confirmación sin enviar. Falta configurar Resend.', id);
    return;
  }
  const resumen = detalle(orden, metadata);
  const revisar = orden.booking_review || orden.enrollment_status === 'review';
  const asunto = orden.checkout_type === 'asesoria_express' ? 'Tu Asesoría Express está confirmada'
    : orden.payment_type === 'reservation' ? 'Recibimos tu anticipo' : 'Confirmación de pago · Maje Nails Academy';
  await Promise.all([
    enviar(cliente.email, asunto, `
      <h2>¡Gracias${cliente.name ? ', ' + escapar(cliente.name) : ''}!</h2>
      ${resumen}
      <p>${instrucciones(orden, grupo)}</p>
      <p><a href="${waLink()}">Contactar a Mariajesus por WhatsApp</a></p>`, `compra-${id}`),
    enviar(OWNER_EMAIL, revisar ? 'Pago recibido · Revisar inscripción' : 'Nueva venta confirmada', `
      <h2>${revisar ? 'Revisa la inscripción' : 'Pago confirmado'}</h2>
      ${fila('Orden', id)}${fila('Cliente', cliente.name)}${fila('Correo', cliente.email)}${fila('Teléfono', cliente.phone)}
      ${resumen}
      ${orden.checkout_type === 'asesoria_express' ? datosAsesoria(metadata) : ''}`, `venta-${id}`),
  ]);
}

export async function POST(req) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !adminDb) return new NextResponse('Webhook sin configurar', { status: 500 });

  let event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get('stripe-signature'), secret);
  } catch {
    return new NextResponse('Firma inválida', { status: 400 });
  }

  try {
    const resultado = await procesarPago(event, { db: adminDb, conceder: concederAccesosDeCompra, confirmar });
    return NextResponse.json({ ok: true, ...resultado });
  } catch (err) {
    console.error('Reintentar orden de Stripe', event.data?.object?.id, err.code || err.name);
    return new NextResponse('No se pudo procesar el pago', { status: 500 });
  }
}
