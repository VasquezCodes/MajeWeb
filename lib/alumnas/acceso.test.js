import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diasRestantes, nuevoVencimiento, materialAutorizado } from './acceso.js';

const ahora = new Date('2026-12-18T12:00:00Z');
const dias = (n) => new Date(ahora.getTime() + n * 24 * 60 * 60 * 1000);

test('una compra de hoy con 60 días de acceso muestra 60 días', () => {
  assert.equal(diasRestantes(nuevoVencimiento(null, ahora, 60), ahora), 60);
});

test('un día empezado cuenta como día restante', () => {
  assert.equal(diasRestantes(dias(0.5), ahora), 1);
});

test('un acceso vencido muestra 0 días, nunca negativo', () => {
  assert.equal(diasRestantes(dias(-3), ahora), 0);
});

test('recomprar con acceso vigente suma los días al vencimiento actual', () => {
  assert.deepEqual(nuevoVencimiento(dias(10), ahora, 60), dias(70));
});

test('recomprar con el acceso vencido cuenta desde hoy', () => {
  assert.deepEqual(nuevoVencimiento(dias(-10), ahora, 60), dias(60));
});

const programa = { materials: [{ title: 'Guía', path: 'programas/p1/guia.pdf' }] };

test('descarga el material de su programa con el acceso vigente', () => {
  assert.deepEqual(materialAutorizado({ expiresAt: dias(5) }, programa, 'programas/p1/guia.pdf', ahora),
    { material: programa.materials[0], individual: false });
  const propio = { title: 'Correcciones', path: 'personal' };
  const matricula = { expiresAt: dias(5), materials: [propio] };
  assert.deepEqual(materialAutorizado(matricula, programa, 'personal', ahora), { material: propio, individual: true });
  assert.equal(materialAutorizado({ expiresAt: dias(5) }, programa, 'personal', ahora), null);
});

test('no descarga sin matrícula, con el acceso vencido ni un archivo fuera del programa', () => {
  assert.equal(materialAutorizado(null, programa, 'programas/p1/guia.pdf', ahora), null);
  assert.equal(materialAutorizado({ expiresAt: dias(-1) }, programa, 'programas/p1/guia.pdf', ahora), null);
  assert.equal(materialAutorizado({ expiresAt: dias(5) }, programa, 'programas/p2/otra.pdf', ahora), null);
});
