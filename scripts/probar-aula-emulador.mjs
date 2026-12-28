// node --env-file=.env.local scripts/probar-aula-emulador.mjs
// Solo usa el proyecto demo y el servidor local. No hace cargos ni envía correos.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import sharp from 'sharp';
import { adminAuth, adminDb } from '../lib/firebaseAdmin.js';
import { PROGRAMAS } from '../lib/alumnas/programas.js';
import { checkoutVip } from '../lib/pagos.mjs';

const { FIREBASE_PROJECT_ID, FIREBASE_AUTH_EMULATOR_HOST, FIRESTORE_EMULATOR_HOST, STRIPE_WEBHOOK_SECRET } = process.env;
assert.ok(FIREBASE_PROJECT_ID?.startsWith('demo-') && !process.env.RESEND_API_KEY && STRIPE_WEBHOOK_SECRET);
assert.ok([FIREBASE_AUTH_EMULATOR_HOST, FIRESTORE_EMULATOR_HOST].every(h => /^127\.0\.0\.1:\d+$/.test(h)));
const base = 'http://127.0.0.1:3000';
const prueba = randomUUID();
const clave = randomUUID();
const dias = n => new Date(Date.now() + n * 86400000);
const json = { 'Content-Type': 'application/json' };
const get = (path, headers) => fetch(base + path, { headers, redirect: 'manual' });
const post = (path, body, headers) => fetch(base + path, {
  headers: body instanceof FormData ? headers : { ...headers, ...json },
  body: body instanceof FormData ? body : JSON.stringify(body), method: 'POST',
});

async function cuenta(nombre, programa) {
  const email = nombre + prueba + '@prueba.test';
  const { uid } = await adminAuth.createUser({ email, displayName: nombre, password: clave });
  if (programa === 'admin') await adminAuth.setCustomUserClaims(uid, { admin: true });
  else {
    await adminDb.doc('enrollments/' + uid + '_' + programa).set({
      uid, programId: programa, startsAt: dias(-3), expiresAt: dias(57), orderIds: [],
    });
  }
  const auth = await fetch('http://' + FIREBASE_AUTH_EMULATOR_HOST + '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo', {
    headers: json, method: 'POST', body: JSON.stringify({ email, password: clave, returnSecureToken: true }),
  });
  const { idToken } = await auth.json();
  const s = await post('/api/alumnas/sesion', { idToken });
  assert.equal(s.status, 200);
  return { uid, sesion: { cookie: s.headers.get('set-cookie').split(';')[0] }, token: { Authorization: 'Bearer ' + idToken } };
}

for (const [id, datos] of Object.entries(PROGRAMAS)) {
  await adminDb.doc('programs/' + id).set(datos, { merge: true });
}
assert.equal((await post('/api/alumnas/sesion', {}, { Origin: 'https://otro.example' })).status, 403);
assert.equal((await post('/api/alumnas/sesion', null)).status, 400);
assert.equal((await fetch(base + '/api/alumnas/sesion', { method: 'POST', body: '{}' })).status, 415);
const admin = await cuenta('maje', 'admin');
const una = await cuenta('Irene', 'vip-online');
const otra = await cuenta('Elena', 'vip-online');
const academia = await cuenta('Rosa', 'builder-gel');
const privado = '/api/alumnas/conversaciones?espacio=privado';
const comunidad = '/api/alumnas/conversaciones?espacio=comunidad';
const panel = '/api/admin/conversaciones?espacio=privado&alumnaId=' + una.uid;
for (const endpoint of ['/api/admin/alumnas', panel]) {
  assert.equal((await get(endpoint)).status, 401);
  assert.equal((await get(endpoint, una.token)).status, 403);
  assert.equal((await get(endpoint, admin.token)).status, 200);
}
assert.equal((await get(comunidad, una.sesion)).status, 403);
assert.equal((await get(privado, academia.sesion)).status, 403);
assert.equal((await get(comunidad, academia.sesion)).status, 200);
const foto = new FormData();
foto.set('texto', 'Consulta individual de prueba');
foto.set('foto', new Blob([await sharp({ create: { width: 50, height: 50, channels: 3, background: 'tan' } }).jpeg().toBuffer()], { type: 'image/jpeg' }), 'foto.jpg');
const mensaje = await post(privado, foto, una.sesion);
assert.equal(mensaje.status, 201, await mensaje.clone().text());
const { hilo } = await mensaje.json();
const consulta = '&hiloId=' + hilo.id + '&fotoId=' + hilo.id;
assert.equal((await get(privado + consulta, una.sesion)).headers.get('content-type'), 'image/webp');
assert.equal((await get(privado + consulta, otra.sesion)).status, 404);
assert.equal((await get(panel + consulta, admin.token)).status, 200);
assert.equal((await post(panel, { hiloId: hilo.id, texto: 'Respuesta de Maje' }, admin.token)).status, 201);
assert.match(await (await get(privado, una.sesion)).text(), /Respuesta de Maje/);
assert.doesNotMatch(await (await get(privado, otra.sesion)).text(), /Respuesta de Maje/);
assert.doesNotMatch(await (await get(comunidad, academia.sesion)).text(), /Consulta individual de prueba/);
console.log('OK · Permisos, foto y respuestas privadas');

const recursos = '/api/admin/materiales';
const guardar = (tipo, campos, token = admin.token) => {
  const form = new FormData();
  for (const [k, v] of Object.entries({ tipo, titulo: 'Recurso privado de Irene', alumna: una.uid, programa: 'vip-online', ...campos })) form.set(k, v);
  return post(recursos, form, token);
};
const pdf = new Blob(['%PDF-1.4\n', 'a'.repeat(850000), '%%EOF'], { type: 'application/pdf' });
assert.equal((await guardar('pdf', { archivo: pdf }, una.token)).status, 403);
assert.equal((await guardar('pdf', { archivo: pdf })).status, 200);
assert.equal((await guardar('video', { enlace: 'https://example.com/no' })).status, 400);
assert.equal((await guardar('video', { enlace: 'https://drive.google.com/file/d/ejemploV1234567/view' })).status, 200);
assert.equal((await guardar('vivo', { fecha: '2027-02-30', enlace: 'https://meet.google.com/abc-defg-hij' })).status, 400);
assert.equal((await guardar('vivo', { fecha: '2027-02-15', enlace: 'https://meet.google.com/abc-defg-hij' })).status, 200);
const ref = adminDb.doc('enrollments/' + una.uid + '_vip-online');
const [guia] = (await ref.get()).data().materials;
const ruta = '/api/alumnas/material?programa=vip-online&archivo=' + guia.path;
assert.deepEqual(await (await get(ruta, una.sesion)).arrayBuffer(), await pdf.arrayBuffer());
assert.equal((await get(ruta, otra.sesion)).status, 403);
const html = await (await get('/alumnas', una.sesion)).text();
assert.match(html, /Recurso privado de Irene/);
assert.match(html, /ejemploV1234567/);
assert.match(html, /abc-defg-hij/);
assert.doesNotMatch(await (await get('/alumnas', otra.sesion)).text(), /Recurso privado de Irene|ejemploV1234567|abc-defg-hij/);
const marcar = (programa, paso) => post('/api/alumnas/practica', { programa, paso, hecho: true }, una.sesion);
assert.equal((await marcar('builder-gel', 'cuticula')).status, 403);
assert.equal((await marcar('vip-online', 'objetivo')).status, 400);
assert.equal((await marcar('vip-online', 'ruta')).status, 200);
assert.deepEqual((await ref.get()).data().completados, ['ruta']);
await ref.update({ expiresAt: dias(-1) });
assert.equal((await get(privado + consulta, una.sesion)).status, 403);
assert.equal((await get(ruta, una.sesion)).status, 403);
assert.equal((await marcar('vip-online', 'ruta')).status, 403);
assert.doesNotMatch(await (await get('/alumnas', una.sesion)).text(), /Recurso privado de Irene|ejemploV1234567|abc-defg-hij/);
const eliminar = recursos + '?programa=vip-online&alumna=' + una.uid + '&id=' + guia.id;
assert.equal((await fetch(base + eliminar, { method: 'DELETE', headers: admin.token })).status, 200);
assert.equal((await ref.collection('archivos').get()).size, 0);
console.log('OK · PDF, video, clase en vivo, progreso y vencimiento');

const id = 'cs_test_' + prueba;
const email = prueba + '@prueba.test';
const stripe = new Stripe('sk_test_demo');
async function evento(pagado, tipo) {
  const session = {
    id, mode: 'payment', payment_status: pagado ? 'paid' : 'unpaid', amount_total: 69700, currency: 'usd',
    customer_details: { name: 'Sofía', email }, metadata: checkoutVip({ enlace: { plan: 'online' } }).metadata,
  };
  const payload = JSON.stringify({ id: 'evt_' + prueba, type: tipo, data: { object: session } });
  const firma = stripe.webhooks.generateTestHeaderString({ payload, secret: STRIPE_WEBHOOK_SECRET });
  return fetch(base + '/api/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': firma }, body: payload });
}
assert.equal((await evento(false, 'checkout.session.completed')).status, 200);
assert.equal((await adminDb.doc('orders/' + id).get()).exists, false);
assert.equal((await evento(true, 'checkout.session.async_payment_succeeded')).status, 200);
assert.equal((await evento(true, 'checkout.session.completed')).status, 200);
const alumna = await adminAuth.getUserByEmail(email);
const matricula = (await adminDb.doc('enrollments/' + alumna.uid + '_vip-online').get()).data();
assert.deepEqual(matricula.orderIds, [id]);
assert.equal(matricula.expiresAt.toMillis() - matricula.startsAt.toMillis(), 60 * 86400000);

const manual = {
  clientName: 'Ana', clientEmail: 'manual' + email, programId: 'dual-system', paymentVerified: true,
  paymentType: 'full', paymentMethod: 'zelle', requestId: prueba, amountPaid: 119700, totalPrice: 119700,
};
const inscribir = extra => post('/api/admin/manual-booking', { ...manual, ...extra }, admin.token);
assert.equal((await inscribir({ paymentVerified: false })).status, 400);
assert.equal((await inscribir({ paymentType: 'reservation' })).status, 400);
assert.equal((await inscribir({})).status, 200);
assert.equal((await (await inscribir({})).json()).repeated, true);
const zelle = await adminAuth.getUserByEmail(manual.clientEmail);
assert.deepEqual((await adminDb.doc('enrollments/' + zelle.uid + '_dual-system').get()).data().orderIds, ['manual_' + prueba]);
console.log('OK · Webhook firmado, pago diferido, reintento, pago manual y 60 días exactos');
await adminDb.terminate();
