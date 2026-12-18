// tests/admin-routes.test.mjs
// Comprueba que las rutas de administración rechazan a quien no es administradora.
//
// Se ejecuta contra el servidor local, nunca contra producción:
//   1. FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm run dev
//   2. node --test tests/        (BASE_URL=http://localhost:3000 por defecto)
//
// Con FIREBASE_AUTH_EMULATOR_HOST, firebase-admin acepta tokens sin firmar y consulta la cuenta al
// "emulador". Esta prueba levanta en ese puerto un emulador mínimo y fabrica los tokens de una
// usuaria normal y de una administradora. Solo hace llamadas de escritura con tokens que deben ser
// rechazados; con el de administradora únicamente lee (GET).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import dotenv from 'dotenv';

dotenv.config({ path: ['.env.local', '.env'], quiet: true });

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID;

const ADMIN_ROUTES = [
  ['GET', '/api/admin/bookings'],
  ['PUT', '/api/admin/bookings'],
  ['DELETE', '/api/admin/bookings?id=prueba-inexistente'],
  ['GET', '/api/admin/blocked-days'],
  ['POST', '/api/admin/blocked-days'],
  ['DELETE', '/api/admin/blocked-days?date=1999-01-01'],
  ['POST', '/api/admin/manual-booking'],
  ['GET', '/api/seed-presencial'],
  ['GET', '/api/temp-update-courses'],
];

function fakeIdToken(uid, claims = {}) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const payload = {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: uid,
    user_id: uid,
    iat: now,
    auth_time: now,
    exp: now + 3600,
    ...claims,
  };
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64(payload)}.`;
}

// Emulador mínimo: responde a accounts:lookup, que firebase-admin usa para ver que la cuenta existe.
let emulator;
before(async () => {
  assert.ok(PROJECT_ID, 'Falta FIREBASE_PROJECT_ID en .env.local o .env');
  emulator = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const ids = JSON.parse(body || '{}').localId || [];
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ users: ids.map((localId) => ({ localId })) }));
    });
  });
  await new Promise((resolve) => emulator.listen(9099, '127.0.0.1', resolve));
});
after(() => emulator.close());

async function call(method, path, token) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const body = ['POST', 'PUT'].includes(method) ? '{}' : undefined;
  const res = await fetch(BASE_URL + path, { method, headers, body });
  return res.status;
}

for (const [method, path] of ADMIN_ROUTES) {
  test(`${method} ${path} sin sesión → 401`, async () => {
    assert.equal(await call(method, path), 401);
  });

  test(`${method} ${path} con token falso → 401`, async () => {
    assert.equal(await call(method, path, 'no-es-un-token'), 401);
  });

  test(`${method} ${path} con sesión de usuaria normal → 403`, async () => {
    assert.equal(await call(method, path, fakeIdToken('usuaria-normal')), 403);
  });
}

// Lo que usa la pantalla de administración al cargar: con sesión de administradora, sí responde.
for (const path of ['/api/admin/bookings', '/api/admin/blocked-days']) {
  test(`GET ${path} con sesión de administradora → 200`, async () => {
    assert.equal(await call('GET', path, fakeIdToken('administradora', { admin: true })), 200);
  });
}
