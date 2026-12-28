// node --test tests/conversaciones.test.mjs
// GET /api/{alumnas|admin}/conversaciones?espacio=comunidad|privado [&alumnaId=UID solo admin privado]
// GET &cursor=... → {hilos,siguiente,puedePublicar} | &hiloId=...&fotoId=... → WebP
// POST {texto,hiloId?} o multipart con foto opcional → 201 {hilo}
// DELETE &hiloId=...&mensajeId=... → {hilo|null}. La pregunta y el hilo comparten id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { MAX_FOTO, MAX_RESPUESTAS, MAX_TEXTO } from '../lib/alumnas/conversaciones.js';
import { comprimirFoto } from '../lib/alumnas/conversacionesFoto.js';
import { atenderConversacion } from '../lib/alumnas/conversacionesServidor.js';

// Doble en memoria para verificar que cada operación resuelve la ruta de la sala correcta.
function aula() {
  const datos = new Map();
  let secuencia = 0;
  function documento(path) {
    return {
      id: path.split('/').at(-1), path, exists: datos.has(path), data: () => datos.get(path),
      collection: (nombre) => coleccion(path + '/' + nombre),
      get: () => documento(path),
    };
  }
  function coleccion(path) {
    let docs = [...datos.keys()].filter((key) => key.slice(0, key.lastIndexOf('/')) === path).map(documento);
    let limite;
    return {
      doc: (id = String(++secuencia).padStart(20, '0')) => documento(path + '/' + id),
      where(campo, op, valor) {
        assert.equal(op, '==');
        docs = docs.filter((d) => d.data()[campo] === valor);
        return this;
      },
      orderBy(campo, sentido) {
        assert.equal(sentido, 'desc');
        docs.sort((a, b) => b.data()[campo].localeCompare(a.data()[campo]));
        return this;
      },
      limit(n) { limite = n; return this; },
      startAfter(cursor) { docs = docs.filter((d) => d.data().actividad < cursor); return this; },
      get: () => ({ docs: docs.slice(0, limite) }),
    };
  }
  const db = {
    collection: coleccion,
    runTransaction: (fn) => fn({
      get: (ref) => ref.get(),
      set: (ref, value) => datos.set(ref.path, value),
      create: (ref, value) => {
        assert.equal(datos.has(ref.path), false);
        datos.set(ref.path, value);
      },
      delete: (ref) => datos.delete(ref.path),
    }),
  };
  const auth = { getUser: (uid) => ({ displayName: uid === 'uid-a' ? 'Ana Apellido' : 'correo@example.org' }) };
  function matricular(uid, programId, fin = 600_000, inicio = -60_000) {
    const fecha = (ms) => ({ toDate: () => new Date(Date.now() + ms) });
    datos.set(`enrollments/${uid}_${programId}`, { uid, programId, expiresAt: fecha(fin), startsAt: fecha(inicio) });
  }
  function pedir(uid, espacio, body, headers = {}) {
    const admin = uid === 'admin';
    const tipo = admin ? 'admin' : 'alumnas';
    const init = { method: 'GET', headers };
    if (body === 'DELETE') init.method = 'DELETE';
    else if (body) {
      init.method = 'POST';
      if (body instanceof FormData) init.body = body;
      else {
        init.headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(body);
      }
    }
    const req = new Request(`http://localhost/api/${tipo}/conversaciones?espacio=${espacio}`, init);
    return atenderConversacion(req, { uid: admin ? undefined : uid, admin, auth, db });
  }
  return { pedir, matricular, datos };
}

async function conFoto(hiloId) {
  const png = await sharp({ create: { width: 48, height: 64, channels: 3, background: '#844832' } })
    .withMetadata({ orientation: 6 }).png().toBuffer();
  const form = new FormData();
  form.set('texto', 'Mi foto');
  if (hiloId) form.set('hiloId', hiloId);
  form.set('foto', new Blob([png], { type: 'image/png' }), 'privado.png');
  return form;
}

test('se exige sesión y matrícula reconocida, vigente y del espacio correspondiente', async () => {
  const { pedir, matricular } = aula();
  assert.equal((await pedir(null, 'privado')).status, 401);
  assert.equal((await pedir('uid-a', 'otro')).status, 400);
  assert.equal((await pedir('admin', 'privado')).status, 400);
  assert.equal((await pedir('admin', 'privado&alumnaId=..%2Fcomunidad')).status, 400);
  assert.equal((await pedir('admin', 'privado&alumnaId=uid-a', { texto: 'Hola' })).status, 403);
  matricular('uid-a', 'desconocido');
  matricular('uid-a', 'builder-gel', -1);
  matricular('uid-a', 'dual-system', 600_000, 60_000);
  matricular('uid-a', 'vip-online');
  assert.equal((await pedir('uid-a', 'comunidad')).status, 403);
  assert.equal((await pedir('uid-a', 'privado')).status, 200);
  matricular('uid-a', 'vip-presencial');
  assert.equal((await pedir('uid-a', 'comunidad')).status, 200);
  matricular('uid-b', 'pedicura-pro');
  assert.equal((await pedir('uid-b', 'privado')).status, 403);
  assert.equal((await pedir('uid-b', 'comunidad')).status, 200);
});

test('ni otra VIP ni la comunidad pueden ver, responder, borrar o descargar una conversación privada', async () => {
  const { pedir, matricular, datos } = aula();
  matricular('uid-a', 'vip-online');
  matricular('uid-b', 'vip-online');
  matricular('uid-b', 'builder-gel');
  const creada = await pedir('uid-a', 'privado', await conFoto());
  assert.equal(creada.status, 201);
  const { hilo } = await creada.json();
  const { id } = hilo;
  const foto = `&hiloId=${id}&fotoId=${id}`;
  const borrar = `&hiloId=${id}&mensajeId=${id}`;
  assert.equal(hilo.foto, true);
  assert.equal(datos.get(`conversaciones/vip_uid-a/hilos/${id}/fotos/${id}`).bytes.length <= 450_000, true);
  assert.equal((await pedir('uid-b', 'privado&alumnaId=uid-a')).status, 400);
  for (const espacio of ['privado', 'comunidad']) {
    assert.deepEqual((await (await pedir('uid-b', espacio)).json()).hilos, []);
    assert.equal((await pedir('uid-b', espacio + foto)).status, 404);
    assert.equal((await pedir('uid-b', espacio, { texto: 'Hola', hiloId: id })).status, 404);
    assert.equal((await pedir('uid-b', espacio + borrar, 'DELETE')).status, 404);
  }
  const destino = 'privado&alumnaId=uid-a';
  const respuesta = await pedir('admin', destino, await conFoto(id));
  assert.equal((await respuesta.json()).hilo.respuestas[0].rol, 'maje');
  for (const [uid, espacio] of [['uid-a', 'privado'], ['admin', destino]]) {
    const imagen = await pedir(uid, espacio + foto);
    assert.equal(imagen.headers.get('content-type'), 'image/webp');
    assert.match(imagen.headers.get('cache-control'), /no-store/);
    const meta = await sharp(await imagen.arrayBuffer()).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.exif, undefined);
    assert.equal(meta.width, 64);
    assert.equal(meta.height, 48);
  }
  matricular('uid-a', 'vip-online', -1);
  for (const [ruta, accion] of [['', null], [foto, null], ['', { texto: 'Hola' }], [borrar, 'DELETE']]) {
    assert.equal((await pedir('uid-a', 'privado' + ruta, accion)).status, 403);
  }
  const historial = await (await pedir('admin', destino)).json();
  assert.equal(historial.puedePublicar, false);
  assert.equal(historial.hilos[0].id, id);
  assert.equal((await pedir('admin', destino, { texto: 'Otra', hiloId: id })).status, 403);
  assert.equal((await pedir('admin', destino + borrar, 'DELETE')).status, 200);
  assert.equal((await pedir('admin', destino + foto)).status, 404);
});

test('la comunidad muestra solo el primer nombre y no permite borrar contenido ajeno', async () => {
  const { pedir, matricular } = aula();
  matricular('uid-a', 'pedicura-pro');
  matricular('uid-b', 'dual-system');
  const { hilo } = await (await pedir('uid-a', 'comunidad', { texto: ' Mi pregunta ' })).json();
  const ruta = `comunidad&hiloId=${hilo.id}`;
  const borrado = ruta + '&mensajeId=' + hilo.id;
  assert.equal((await pedir('uid-b', borrado, 'DELETE')).status, 403);
  const { hilo: vista } = await (await pedir('uid-b', 'comunidad', await conFoto(hilo.id))).json();
  assert.equal(vista.nombre, 'Ana');
  assert.equal(vista.texto, 'Mi pregunta');
  assert.equal(vista.puedeBorrar, false);
  assert.equal(vista.respuestas[0].nombre, 'Alumna');
  assert.equal(vista.respuestas[0].puedeBorrar, true);
  assert.doesNotMatch(JSON.stringify(vista), /Apellido|uid-|autorId|correo|@|privado.png/);
  const respuesta = vista.respuestas[0].id;
  const { hilo: restante } = await (await pedir('uid-a', borrado, 'DELETE')).json();
  assert.equal(restante.borrado, true);
  assert.equal(restante.respuestas.length, 1);
  assert.equal((await pedir('uid-a', ruta + '&mensajeId=' + respuesta, 'DELETE')).status, 403);
  assert.equal((await pedir('uid-b', 'comunidad', { texto: 'Hola', hiloId: hilo.id })).status, 404);
  assert.equal((await pedir('uid-b', ruta + '&mensajeId=' + respuesta, 'DELETE')).status, 200);
  assert.equal((await pedir('uid-a', ruta + '&fotoId=' + respuesta)).status, 404);
  assert.deepEqual((await (await pedir('uid-a', 'comunidad')).json()).hilos, []);
});

test('rechaza mensajes vacíos, suplantación, identificadores inválidos, correo y exceso de tamaño', async () => {
  const { pedir, matricular } = aula();
  matricular('uid-a', 'builder-gel');
  for (const datos of [
    { texto: '   ' }, { texto: 'correo@example.org' }, { texto: 'a'.repeat(MAX_TEXTO + 1) },
    { texto: 'Hola', hiloId: '../otro' }, { texto: 'Hola', rol: 'maje' }, { texto: 'Hola', alumnaId: 'uid-b' },
  ]) assert.equal((await pedir('uid-a', 'comunidad', datos)).status, 400);
  assert.equal((await pedir('uid-a', 'comunidad', { texto: 'Hola' }, { origin: 'https://otro.test' })).status, 403);
  assert.equal((await pedir('uid-a', 'comunidad', { texto: 'x'.repeat(20_000) })).status, 413);
  const form = await conFoto();
  form.set('foto', new Blob([Buffer.alloc(MAX_FOTO + 1)], { type: 'image/png' }), 'grande.png');
  assert.equal((await pedir('uid-a', 'comunidad', form)).status, 413);
  form.set('foto', new Blob(['<svg/>'], { type: 'image/jpeg' }), 'falsa.jpg');
  assert.equal((await pedir('uid-a', 'comunidad', form)).status, 415);
});

test('paginación sin duplicados, límite de envíos y tope por hilo', async () => {
  const { pedir, matricular } = aula();
  matricular('uid-a', 'builder-gel');
  for (let i = 0; i < 12; i++) {
    assert.equal((await pedir('uid-a', 'comunidad', { texto: String(i) })).status, 201);
  }
  assert.equal((await pedir('uid-a', 'comunidad', { texto: 'Otra' })).status, 429);
  const { hilos, siguiente } = await (await pedir('uid-a', 'comunidad')).json();
  const pagina = await (await pedir('uid-a', 'comunidad&cursor=' + siguiente)).json();
  assert.equal(new Set([...hilos, ...pagina.hilos].map((h) => h.id)).size, 12);
  assert.equal(pagina.siguiente, null);
  const respuesta = { texto: 'Respuesta', hiloId: hilos[0].id };
  for (let i = 0; i < MAX_RESPUESTAS; i++) {
    assert.equal((await pedir('admin', 'comunidad', respuesta)).status, 201);
  }
  assert.equal((await pedir('admin', 'comunidad', respuesta)).status, 409);
});

test('acepta JPEG, PNG y WebP reales, rechaza etiquetas falsas y elimina los metadatos', async () => {
  for (const formato of ['jpeg', 'png', 'webp']) {
    const imagen = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } })
      .withMetadata().toFormat(formato).toBuffer();
    const webp = await comprimirFoto(new Blob([imagen], { type: 'image/' + formato }));
    assert.ok(webp.length <= 450_000);
    const meta = await sharp(webp).metadata();
    assert.equal(meta.format, 'webp');
    for (const campo of ['exif', 'icc', 'iptc', 'xmp']) assert.equal(meta[campo], undefined);
    const tipoFalso = formato === 'jpeg' ? 'image/png' : 'image/jpeg';
    assert.equal(await comprimirFoto(new Blob([imagen], { type: tipoFalso })), null);
  }
});

test('reduce una imagen compleja hasta que cabe en el documento de la foto', async () => {
  const entrada = await sharp({ create: {
    width: 1600, height: 1600, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 60 },
  } }).jpeg({ quality: 92 }).toBuffer();
  assert.ok(entrada.length > 450_000 && entrada.length <= MAX_FOTO);
  const webp = await comprimirFoto(new Blob([entrada], { type: 'image/jpeg' }));
  assert.ok(webp.length <= 450_000);
  assert.ok((await sharp(webp).metadata()).width < 1440);
});
