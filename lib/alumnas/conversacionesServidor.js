import { mismoOrigen } from './origen.js';
import { espaciosVigentes } from './programas.js';
import { MAX_FOTO, MAX_RESPUESTAS, errorFoto, errorTexto } from './conversaciones.js';
import { comprimirFoto } from './conversacionesFoto.js';

const POR_PAGINA = 8;
const CABECERAS = {
  'Cache-Control': 'private, no-store',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
};

class ErrorConversacion extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.status = status;
  }
}

function exigir(condicion, status = 400, mensaje = 'Solicitud no válida.') {
  if (!condicion) throw new ErrorConversacion(status, mensaje);
}

function json(datos, status = 200) {
  return Response.json(datos, { status, headers: CABECERAS });
}

function idMensaje(id) {
  exigir(typeof id === 'string' && /^[a-zA-Z0-9]{20}$/.test(id));
  return id;
}

function destino(req, { uid, admin }) {
  exigir(admin || uid, 401, 'Inicia sesión para ver las conversaciones.');
  const params = new URL(req.url).searchParams;
  const espacio = params.get('espacio');
  exigir(espacio === 'comunidad' || espacio === 'privado');
  const privado = espacio === 'privado';
  const campos = ['espacio'];
  if (admin && privado) campos.push('alumnaId');
  if (req.method === 'DELETE') campos.push('hiloId', 'mensajeId');
  if (req.method === 'GET') {
    if (params.has('fotoId')) campos.push('hiloId', 'fotoId');
    else campos.push('cursor');
  }
  for (const campo of params.keys()) {
    exigir(campos.includes(campo) && params.getAll(campo).length === 1);
  }
  // El único selector de alumna en la ruta de alumnas es la cookie verificada.
  const alumnaId = admin ? params.get('alumnaId') : uid;
  if (!admin || privado) {
    exigir(alumnaId && /^[\w-]{1,128}$/.test(alumnaId), 400, 'Alumna no válida.');
  }
  return { params, espacio, alumnaId, sala: privado ? `vip_${alumnaId}` : 'comunidad' };
}

async function tieneMatricula({ db, espacio, alumnaId }, tx) {
  const consulta = db.collection('enrollments').where('uid', '==', alumnaId);
  const { docs } = await (tx ? tx.get(consulta) : consulta.get());
  const ahora = new Date();
  const programas = docs.flatMap((doc) => {
    const { programId, uid, startsAt, expiresAt } = doc.data();
    if (uid !== alumnaId || doc.id !== `${uid}_${programId}` || startsAt?.toDate() > ahora) return [];
    return [{ id: programId, expiresAt: expiresAt?.toDate() }];
  });
  return espaciosVigentes(programas, ahora)[espacio];
}

async function verificarAcceso(actor, metodo, tx) {
  // Maje puede revisar y moderar el historial aunque la matrícula ya haya vencido.
  if (actor.admin && (actor.espacio === 'comunidad' || metodo !== 'POST')) return;
  exigir(await tieneMatricula(actor, tx), 403, 'Este espacio requiere una matrícula vigente.');
}

function primerNombre(nombre) {
  const primero = nombre?.trim().split(/\s+/)[0];
  if (!primero || nombre.includes('@') || /^maje$/i.test(primero)) return 'Alumna';
  return /^\p{L}[\p{L}\p{M}'’-]{0,29}$/u.test(primero) ? primero : 'Alumna';
}

function esPropio(mensaje, { uid, admin }) {
  return admin ? mensaje.rol === 'maje' : mensaje.rol === 'alumna' && mensaje.autorId === uid;
}

// Lista explícita de campos públicos. Nunca devolver el documento ni el uid.
function vistaHilo(id, hilo, actor) {
  if (!hilo) return null;
  function vista({ id, nombre, rol, texto, creadoEn, foto, autorId }) {
    const propio = esPropio({ rol, autorId }, actor);
    return { id, nombre, rol, texto, creadoEn, foto, propio, puedeBorrar: propio || !!actor.admin };
  }
  return {
    ...(hilo.pregunta ? vista(hilo.pregunta) : { id, borrado: true }),
    respuestas: hilo.respuestas.map(vista),
  };
}

async function listar(actor) {
  let consulta = actor.hilos.orderBy('actividad', 'desc').limit(POR_PAGINA + 1);
  const cursor = actor.params.get('cursor');
  if (cursor !== null) {
    exigir(/^\d{13}_[A-Za-z0-9]{20}$/.test(cursor));
    consulta = consulta.startAfter(cursor);
  }
  const [resultado, puedePublicar] = await Promise.all([
    consulta.get(),
    actor.admin && actor.espacio === 'privado' ? tieneMatricula(actor) : true,
  ]);
  const { docs } = resultado;
  const pagina = docs.slice(0, POR_PAGINA);
  return json({
    puedePublicar,
    hilos: pagina.map((doc) => vistaHilo(doc.id, doc.data(), actor)),
    siguiente: docs.length > POR_PAGINA ? pagina.at(-1).data().actividad : null,
  });
}

async function verFoto({ hilos, params }) {
  const hilo = hilos.doc(idMensaje(params.get('hiloId')));
  const doc = await hilo.collection('fotos').doc(idMensaje(params.get('fotoId'))).get();
  exigir(doc.exists, 404, 'La foto ya no está disponible.');
  return new Response(doc.data().bytes, { headers: { ...CABECERAS, 'Content-Type': 'image/webp' } });
}

// También limita el cuerpo si la petición llega en fragmentos, sin Content-Length.
async function leerEnvio(req, espacio) {
  const type = req.headers.get('content-type') ?? '';
  const esJson = /^application\/json(?:;|$)/i.test(type);
  exigir(esJson || /^multipart\/form-data;/i.test(type), 415, 'Formato de mensaje no válido.');
  const max = (esJson ? 0 : MAX_FOTO) + 16_384;
  const tamano = () => new ErrorConversacion(413, 'El mensaje es demasiado grande. La foto debe pesar hasta 3 MB.');
  if (Number(req.headers.get('content-length')) > max) throw tamano();
  exigir(req.body);
  const lector = req.body.getReader();
  const partes = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await lector.cancel();
      throw tamano();
    }
    partes.push(value);
  }
  const cuerpo = new Response(Buffer.concat(partes), { headers: { 'content-type': type } });
  let campos;
  if (esJson) {
    campos = await cuerpo.json().catch(() => null);
    exigir(campos && typeof campos === 'object' && !Array.isArray(campos) && !('foto' in campos));
  } else {
    const form = await cuerpo.formData().catch(() => null);
    exigir(form);
    campos = Object.fromEntries(form);
    exigir([...form.keys()].length === Object.keys(campos).length);
  }
  exigir(Object.keys(campos).every((k) => ['texto', 'hiloId', 'foto'].includes(k)));
  const { texto, hiloId, foto } = campos;
  const error = errorTexto(texto, espacio);
  exigir(!error, 400, error);
  if (hiloId !== undefined) idMensaje(hiloId);
  if (foto !== undefined) {
    const problema = errorFoto(foto);
    exigir(!problema, foto.size > MAX_FOTO ? 413 : 415, problema);
  }
  return { texto: texto.trim(), hiloId, foto };
}

// Se reserva el turno antes de decodificar imágenes. El límite se comparte entre espacios.
async function limitarEnvios({ db, admin, uid }) {
  if (admin) return;
  const ref = db.collection('limitesConversaciones').doc(uid);
  await db.runTransaction(async (tx) => {
    const doc = await tx.get(ref);
    const ahora = Date.now();
    const envios = (doc.data()?.envios ?? []).filter((ms) => ms > ahora - 60_000);
    exigir(envios.length < 12, 429, 'Espera un minuto antes de enviar otro mensaje.');
    tx.set(ref, { envios: [...envios, ahora] });
  });
}

async function publicar(req, actor) {
  const { db, auth, admin, uid, hilos, espacio } = actor;
  const { texto, hiloId, foto } = await leerEnvio(req, espacio);
  await limitarEnvios(actor);
  const bytes = foto ? await comprimirFoto(foto) : null;
  exigir(!foto || bytes, 415, 'No pudimos procesar la foto. Prueba con otra imagen JPEG, PNG o WebP.');
  const nombre = admin ? 'Maje' : primerNombre((await auth.getUser(uid)).displayName);
  const ref = hiloId ? hilos.doc(hiloId) : hilos.doc();
  const id = hiloId ? ref.collection('fotos').doc().id : ref.id;
  const hilo = await db.runTransaction(async (tx) => {
    await verificarAcceso(actor, 'POST', tx);
    let anterior;
    if (hiloId) {
      anterior = (await tx.get(ref)).data();
      exigir(anterior?.pregunta, 404, 'La pregunta ya no está disponible.');
      exigir(anterior.respuestas.length < MAX_RESPUESTAS, 409, 'Este hilo está lleno. Inicia otra conversación.');
    }
    const ahora = Date.now();
    const mensaje = {
      id, texto, nombre, foto: !!bytes, creadoEn: new Date(ahora).toISOString(),
      rol: admin ? 'maje' : 'alumna', autorId: admin ? null : uid,
    };
    // El id desempata la paginación sin un índice compuesto.
    const datos = {
      actividad: `${ahora}_${ref.id}`,
      pregunta: anterior ? anterior.pregunta : mensaje,
      respuestas: anterior ? [...anterior.respuestas, mensaje] : [],
    };
    if (anterior) tx.set(ref, datos);
    else tx.create(ref, datos);
    if (bytes) tx.create(ref.collection('fotos').doc(id), { bytes });
    return datos;
  });
  return json({ hilo: vistaHilo(ref.id, hilo, actor) }, 201);
}

async function borrar(actor) {
  const { db, hilos, params, admin } = actor;
  const ref = hilos.doc(idMensaje(params.get('hiloId')));
  const id = idMensaje(params.get('mensajeId'));
  const hilo = await db.runTransaction(async (tx) => {
    await verificarAcceso(actor, 'DELETE', tx);
    const datos = (await tx.get(ref)).data();
    const mensaje = ref.id === id ? datos?.pregunta : datos?.respuestas.find((m) => m.id === id);
    exigir(mensaje, 404, 'El mensaje ya no está disponible.');
    exigir(admin || esPropio(mensaje, actor), 403, 'Solo puedes borrar tus propios mensajes.');
    if (mensaje.foto) tx.delete(ref.collection('fotos').doc(id));
    // Borrar una pregunta no elimina las respuestas de otras autoras.
    if (ref.id === id) datos.pregunta = null;
    else datos.respuestas = datos.respuestas.filter((m) => m.id !== id);
    if (!datos.pregunta && !datos.respuestas.length) {
      tx.delete(ref);
      return null;
    }
    tx.set(ref, datos);
    return datos;
  });
  return json({ hilo: vistaHilo(ref.id, hilo, actor) });
}

export async function atenderConversacion(req, sesion) {
  try {
    const actor = { ...sesion, ...destino(req, sesion) };
    if (req.method !== 'GET') {
      exigir(mismoOrigen(req), 403, 'Origen no permitido.');
    }
    if (req.method !== 'DELETE') await verificarAcceso(actor, req.method);
    actor.hilos = actor.db.collection('conversaciones').doc(actor.sala).collection('hilos');
    if (req.method === 'POST') return await publicar(req, actor);
    if (req.method === 'DELETE') return await borrar(actor);
    if (actor.params.has('fotoId')) return await verFoto(actor);
    return await listar(actor);
  } catch (error) {
    if (error instanceof ErrorConversacion) return json({ error: error.message }, error.status);
    console.error('No se pudo completar la operación de conversaciones.', error.code);
    return json({ error: 'No pudimos completar la operación. Inténtalo de nuevo.' }, 500);
  }
}
