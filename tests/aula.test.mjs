import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAMAS, espaciosVigentes } from '../lib/alumnas/programas.js';
import { avance, PRACTICA } from '../lib/alumnas/practica.js';
import { visiblePara } from '../lib/alumnas/acceso.js';
import { enlaceVivo, fechaValida, idProgramaValido, reproductor } from '../lib/alumnas/materiales.js';
import { mismoOrigen } from '../lib/alumnas/origen.js';

const ahora = new Date('2026-12-28T15:00:00Z');
const manana = new Date('2026-12-29T15:00:00Z');
const vip = { id: 'vip-online', expiresAt: manana };
const academia = { id: 'dual-system', expiresAt: manana };

test('los cinco programas duran 60 días y cada uno tiene su guía específica', () => {
  assert.equal(Object.keys(PROGRAMAS).length, 5);
  assert.deepEqual(Object.keys(PROGRAMAS).sort(), Object.keys(PRACTICA).sort());
  for (const [id, programa] of Object.entries(PROGRAMAS)) {
    assert.equal(programa.accessDays, 60);
    const claves = PRACTICA[id].map(p => p[0]);
    assert.ok(claves.length && new Set(claves).size === claves.length);
    assert.equal(avance({ id, completados: claves }).porcentaje, 100);
    assert.equal(avance({ id, completados: [claves[0], claves[0], 'otro'] }).hechos, 1);
  }
});

test('cada matrícula da solo su espacio y una compra adicional conserva el anterior', () => {
  assert.deepEqual(espaciosVigentes([vip], ahora), { comunidad: false, privado: true });
  assert.deepEqual(espaciosVigentes([academia], ahora), { comunidad: true, privado: false });
  assert.deepEqual(espaciosVigentes([vip, academia], ahora), { comunidad: true, privado: true });
  assert.deepEqual(espaciosVigentes([{ ...vip, startsAt: manana }], ahora), { comunidad: false, privado: false });
  assert.deepEqual(espaciosVigentes([vip, academia], manana), { comunidad: false, privado: false });
  assert.deepEqual(espaciosVigentes([{ ...vip, id: 'otro' }], ahora), { comunidad: false, privado: false });
});

test('la vigencia empieza en la hora inicial y se cierra al vencer', () => {
  assert.equal(visiblePara(null, ahora), false);
  assert.equal(visiblePara({ startsAt: manana, expiresAt: manana }, ahora), false);
  assert.equal(visiblePara({ startsAt: ahora, expiresAt: manana }, ahora), true);
  assert.equal(visiblePara(academia, manana), false);
  assert.equal(idProgramaValido('vip-online'), true);
  assert.equal(idProgramaValido('../otro'), false);
});

test('video utiliza solo reproductores admitidos y se puede volver a validar', () => {
  for (const [entrada, salida] of [
    ['https://youtu.be/aB3456789-_?si=info', 'https://www.youtube-nocookie.com/embed/aB3456789-_'],
    ['https://vimeo.com/12345678/abc77', 'https://player.vimeo.com/video/12345678?h=abc77'],
    ['https://drive.google.com/file/d/abc0123456789/view?usp=sharing', 'https://drive.google.com/file/d/abc0123456789/preview'],
  ]) {
    assert.equal(reproductor(entrada), salida);
    assert.equal(reproductor(salida), salida);
  }
  for (const url of ['http://youtu.be/aB3456789-_', 'https://youtube.com.example/watch?v=aB3456789-_', 'https://usuario@vimeo.com/123456', '', null]) {
    assert.equal(reproductor(url), null);
  }
});

test('los vivos requieren un enlace realista de Meet o Zoom y una fecha de calendario', () => {
  for (const url of ['https://meet.google.com/abc-defg-hij', 'https://us02web.zoom.us/j/123456789?pwd=abc']) {
    assert.equal(enlaceVivo(url), url);
  }
  assert.equal(enlaceVivo('https://zoom.us.example/j/123456789'), null);
  assert.equal(enlaceVivo('https://meet.google.com/'), null);
  assert.equal(enlaceVivo('https://usuario@meet.google.com/abc-defg-hij'), null);
  assert.equal(enlaceVivo('https://meet.google.com:8000/abc-defg-hij'), null);
  assert.equal(reproductor('https://vimeo.com/12345678?x=' + 'a'.repeat(1200)), null);
  assert.equal(fechaValida('2028-02-29'), true);
  assert.equal(fechaValida('2027-02-29'), false);
});

test('las escrituras desde el navegador tienen que venir del propio sitio', () => {
  const request = headers => new Request('https://aula.example/api', { headers });
  assert.equal(mismoOrigen(request({ origin: 'https://aula.example' })), true);
  assert.equal(mismoOrigen(request({ origin: 'https://otro.example' })), false);
  assert.equal(mismoOrigen(request({ origin: 'null' })), false);
  assert.equal(mismoOrigen(request({ origin: 'https://aula.example', 'sec-fetch-site': 'cross-site' })), false);
});
