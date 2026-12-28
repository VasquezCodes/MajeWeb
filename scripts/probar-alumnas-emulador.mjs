// Prueba de punta a punta de la plataforma de alumnas contra los emuladores de Firebase y `next dev`.
// Requisitos: emuladores auth/firestore/storage en marcha, `npm run dev` con .env.local apuntando a ellos.
// Uso: node --env-file=.env.local scripts/probar-alumnas-emulador.mjs
import assert from 'node:assert/strict';
import { getAuth } from 'firebase-admin/auth';
import { getStorage } from 'firebase-admin/storage';
import { adminDb } from '../lib/firebaseAdmin.js';
import { concederAcceso, concederAccesosDeCompra } from '../lib/alumnas/alta.js';

if (!process.env.FIREBASE_PROJECT_ID?.startsWith('demo-') || process.env.RESEND_API_KEY ||
    !['FIREBASE_AUTH_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST']
      .every(key => /^127\.0\.0\.1:\d+$/.test(process.env[key]))) throw new Error('Usa solo emuladores locales y desactiva Resend.');

const WEB = 'http://127.0.0.1:3000';
const DIA = 24 * 60 * 60 * 1000;
const bucket = getStorage().bucket(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET);

// --- Datos de prueba
await adminDb.doc('programs/prog-a').set({ title: 'Mentoría A', accessDays: 60, materials: [{ title: 'Guía A', path: 'programas/prog-a/guia.pdf' }] });
await adminDb.doc('programs/prog-b').set({ title: 'Mentoría B', accessDays: 30, materials: [{ title: 'Guía B', path: 'programas/prog-b/guia.pdf' }] });
await adminDb.doc('programs/prog-vieja').set({ title: 'Mentoría Vieja', accessDays: 60, materials: [{ title: 'Guía vieja', path: 'programas/prog-vieja/guia.pdf' }] });
await bucket.file('programas/prog-a/guia.pdf').save('contenido A');
await bucket.file('programas/prog-b/guia.pdf').save('contenido B');
await bucket.file('programas/prog-vieja/guia.pdf').save('contenido viejo');

const sufijo = Date.now();
const emailA = `ana${sufijo}@prueba.test`;
const emailB = `bea${sufijo}@prueba.test`;

const altaA = await concederAcceso({ email: emailA, nombre: 'Ana', programId: 'prog-a', orderId: 'cs_1' });
assert.equal(altaA.nueva, true, 'Ana es alumna nueva');
assert.ok(altaA.enlace, 'Ana recibe enlace para elegir contraseña');
await concederAcceso({ email: emailA, nombre: 'Ana', programId: 'prog-a', orderId: 'cs_1' }); // reintento de Stripe
await concederAcceso({ email: emailA, nombre: 'Ana', programId: 'prog-vieja', orderId: 'cs_2' });
await concederAcceso({ email: emailB, nombre: 'Bea', programId: 'prog-b', orderId: 'cs_3' });
assert.equal(await concederAcceso({ email: emailB, programId: 'no-es-programa', orderId: 'cs_4' }), null);

// Acceso VIP confirmado. Un anticipo previo no habilita el aula.
const emailC = `cata${sufijo}@prueba.test`;
await adminDb.doc('programs/vip-online').set({ title: 'Ruta VIP Online', accessDays: 60 }, { merge: true });
const session = { id: 'cs_5', mode: 'payment', payment_status: 'paid', currency: 'usd',
  amount_total: 69700, customer_details: { email: emailC, name: 'Cata' },
  metadata: { type: 'vip', plan: 'online', program_id: 'vip-online', payment_type: 'full' } };
assert.equal(await concederAccesosDeCompra({ session: { ...session, amount_total: 13940 } }), null);
await concederAccesosDeCompra({ session });
const uidC = (await getAuth().getUserByEmail(emailC)).uid;
assert.ok((await adminDb.doc(`enrollments/${uidC}_vip-online`).get()).exists, 'acceso por pago VIP completo');

const uidA = (await getAuth().getUserByEmail(emailA)).uid;
const uidB = (await getAuth().getUserByEmail(emailB)).uid;
const matA = (await adminDb.doc(`enrollments/${uidA}_prog-a`).get()).data();
assert.deepEqual(matA.orderIds, ['cs_1'], 'el reintento no duplica la compra');
const diasA = (matA.expiresAt.toDate() - Date.now()) / DIA;
assert.ok(diasA > 59.9 && diasA <= 60, `vence en 60 días (vence en ${diasA})`);
await adminDb.doc(`enrollments/${uidA}_prog-vieja`).update({ expiresAt: new Date(Date.now() - 2 * DIA) });

await getAuth().updateUser(uidA, { password: 'clave-ana-123' });
await getAuth().updateUser(uidB, { password: 'clave-bea-123' });

// --- Login real: Firebase Auth (emulador) + cookie de sesión de nuestra API
async function entrar(email, password) {
  const r = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) }
  );
  const { idToken } = await r.json();
  const s = await fetch(`${WEB}/api/alumnas/sesion`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) });
  assert.equal(s.status, 200, `sesión de ${email}`);
  return s.headers.get('set-cookie').split(';')[0];
}
const cookieA = await entrar(emailA, 'clave-ana-123');
const cookieB = await entrar(emailB, 'clave-bea-123');

const pedir = (ruta, cookie) => fetch(`${WEB}${ruta}`, { headers: cookie ? { cookie } : {}, redirect: 'manual' });
const material = (programa, archivo) => `/api/alumnas/material?programa=${programa}&archivo=${encodeURIComponent(archivo)}`;

// --- Sin sesión
assert.equal((await pedir('/alumnas')).headers.get('location')?.endsWith('/alumnas/login') ?? false, true, 'sin sesión redirige al login');
assert.equal((await pedir(material('prog-a', 'programas/prog-a/guia.pdf'))).status, 401);
assert.equal((await pedir('/alumnas', 'sesion_alumna=falsa')).status, 307, 'cookie falsa redirige al login');

// --- Ana ve lo suyo y solo lo suyo
const htmlA = await (await pedir('/alumnas', cookieA)).text();
assert.ok(htmlA.includes('Mentoría A') && htmlA.includes('Mentoría Vieja'), 'Ana ve sus dos programas');
assert.ok(!htmlA.includes('Mentoría B'), 'Ana no ve el programa de Bea');
assert.match(htmlA, /60 días restantes/, 'Ana ve 60 días en Mentoría A');
assert.ok(htmlA.includes('Acceso vencido') && !htmlA.includes('Guía vieja'), 'el programa vencido no muestra material');

const propio = await pedir(material('prog-a', 'programas/prog-a/guia.pdf'), cookieA);
assert.equal(propio.status, 307, 'Ana descarga su material');
assert.equal(await (await fetch(propio.headers.get('location'))).text(), 'contenido A');
assert.equal((await pedir(material('prog-b', 'programas/prog-b/guia.pdf'), cookieA)).status, 403, 'Ana no descarga el material de Bea');
assert.equal((await pedir(material('prog-a', 'programas/prog-b/guia.pdf'), cookieA)).status, 403, 'Ana no descarga otro archivo con su programa');
assert.equal((await pedir(material('prog-vieja', 'programas/prog-vieja/guia.pdf'), cookieA)).status, 403, 'vencido: sin descarga');

// --- Bea
const htmlB = await (await pedir('/alumnas', cookieB)).text();
assert.ok(htmlB.includes('Mentoría B') && !htmlB.includes('Mentoría A'), 'Bea solo ve lo suyo');
assert.match(htmlB, /30 días restantes/, 'Bea ve 30 días');
assert.equal((await pedir(material('prog-a', 'programas/prog-a/guia.pdf'), cookieB)).status, 403, 'Bea no descarga el material de Ana');

// --- Sesión revocada (lo que hace «Cerrar sesión»)
await getAuth().revokeRefreshTokens(uidA);
await new Promise((r) => setTimeout(r, 1100)); // la revocación se compara por segundos
assert.equal((await pedir('/alumnas', cookieA)).status, 307, 'tras revocar, la cookie de Ana ya no sirve');

console.log('OK: todas las comprobaciones de la plataforma de alumnas pasaron');
process.exit(0);
