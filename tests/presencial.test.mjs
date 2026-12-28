// node --test tests/presencial.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as presencial from '../lib/presencial.js';
import { PROGRAMAS } from '../lib/alumnas/programas.js';

const curso = { title: 'Clase de prueba', price: 80000, capacity: 4, enrolled: 3, startDate: '2099-06-15' };
const pago = {
    requestId: 'prueba-001', clientName: 'Ana', clientEmail: ' Ana@example.org ',
    paymentType: 'full', paymentMethod: 'zelle', paymentVerified: true,
    amountPaid: 80000, totalPrice: 80000, programId: 'builder-gel',
};

test('el cierre usa la medianoche de Orlando en invierno y verano', () => {
    for (const [antes, despues] of [
        ['2026-12-29T04:59:59Z', '2026-12-29T05:00:00Z'],
        ['2026-06-29T03:59:59Z', '2026-06-29T04:00:00Z'],
    ]) {
        const dia = despues.slice(0, 10);
        const ejemplo = { ...curso, startDate: dia };
        assert.ok(presencial.claseProxima(ejemplo, presencial.hoyEnOrlando(new Date(antes))));
        assert.equal(presencial.claseProxima(ejemplo, presencial.hoyEnOrlando(new Date(despues))), null);
    }
});

test('el catálogo descarta marzo, fechas inválidas y datos incompletos sin cambiar los documentos', () => {
    const hoy = '2026-12-28';
    for (const startDate of ['2026-03-14', '2026-12-28', '2099-02-29', '2099-6-15', '', null, undefined, {}]) {
        assert.equal(presencial.claseProxima({ ...curso, startDate }, hoy), null);
    }
    for (const datos of [{ price: 0 }, { price: '80000' }, { capacity: 0 }, { enrolled: -1 }, { active: false }]) {
        assert.equal(presencial.claseProxima({ ...curso, ...datos }, hoy), null);
    }
    const datos = Object.freeze({ ...curso, endDate: '2099-06-16', enrolled: 4, dates: '14-15 Marzo' });
    const futuro = presencial.claseProxima(datos, hoy);
    assert.equal(futuro.isFull, true);
    assert.match(futuro.dates, /15.*16.*junio.*2099/);
    assert.equal(datos.dates, '14-15 Marzo');
});

// Carga el POST real con dependencias locales. No inicializa SDK ni lee credenciales.
function cargarRuta(ruta) {
    const fuente = readFileSync(new URL('../app/api/' + ruta + '/route.js', import.meta.url), 'utf8');
    const { outputText } = ts.transpileModule(fuente, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    return (dependencias, env) => {
        const exports = {};
        runInNewContext(outputText, {
            exports, process: { env }, console: { error() {} },
            require: id => {
                assert.ok(Object.hasOwn(dependencias, id), id);
                return dependencias[id];
            },
        });
        return async body => exports.POST(new Request('http://localhost', { method: 'POST', body: JSON.stringify(body) }));
    };
}
const checkout = cargarRuta('presencial/checkout');
const manual = cargarRuta('admin/manual-booking');

function entorno({ alta = () => ({ correoEnviado: true }), sinCorreo = false, sinPermiso = false, fallaEnvio = false, fallaEstado = false } = {}) {
    const docs = new Map();
    const sesiones = [];
    const matriculas = [];
    const envios = [];
    const adminDb = {
        collection: nombre => ({
            doc(id) {
                const path = nombre + '/' + id;
                return {
                    path,
                    get: () => ({ exists: docs.has(path), data: () => docs.get(path) }),
                    update: datos => {
                        if (fallaEstado) throw new Error('Fallo al guardar');
                        docs.set(path, { ...docs.get(path), ...datos });
                    },
                };
            },
        }),
        runTransaction: fn => fn({
            get: ref => ref.get(),
            set: (ref, datos) => docs.set(ref.path, datos),
            update: (ref, { enrolled }) => ref.update({ enrolled: docs.get(ref.path).enrolled + enrolled }),
        }),
        batch() {
            const cambios = [];
            return {
                update: (ref, datos) => cambios.push(() => ref.update(datos)),
                commit: () => cambios.forEach(aplicar => aplicar()),
            };
        },
    };
    const dependencias = {
        'next/server': { NextResponse: Response },
        '@/lib/presencial': presencial,
        '@/lib/firebaseAdmin': { adminDb },
        '@/lib/requireAdmin': { requireAdmin: () => sinPermiso ? new Response(null, { status: 403 }) : null },
        '@/lib/alumnas/programas': { PROGRAMAS },
        '@/lib/alumnas/alta': { concederAcceso: datos => { matriculas.push(datos); return alta(); } },
        'firebase-admin/firestore': { FieldValue: { increment: n => n, serverTimestamp: () => new Date() } },
        '@/lib/stripe': { default: { checkout: { sessions: { create: datos => {
            sesiones.push(datos);
            return { url: 'https://example.org/pago' };
        } } } } },
        resend: { Resend: class {
            emails = { send(datos, opciones) {
                envios.push({ ...datos, ...opciones });
                return fallaEnvio ? { error: { message: 'Falló' } } : { data: { id: 'correo' } };
            } };
        } },
    };
    const env = { NEXT_PUBLIC_BASE_URL: 'https://example.org/', RESEND_API_KEY: sinCorreo ? '' : 'prueba' };
    return { docs, sesiones, matriculas, envios, pagar: checkout(dependencias, env), registrar: manual(dependencias, env) };
}

test('checkout rechaza peticiones directas para clases pasadas, inválidas o agotadas antes de Stripe', async () => {
    const { docs, pagar, sesiones } = entorno();
    for (const courseId of ['', 'curso/otro/id', null, {}]) assert.equal((await pagar({ courseId })).status, 400);
    const courseId = 'manicura';
    assert.equal((await pagar({ courseId })).status, 404);
    for (const datos of [{ startDate: '2026-03-14' }, { startDate: undefined }, { enrolled: 4 }]) {
        docs.set('presencial_courses/' + courseId, { ...curso, ...datos });
        assert.equal((await pagar({ courseId, startDate: curso.startDate })).status, 409);
    }
    assert.equal(sesiones.length, 0);
});

test('checkout cobra el precio de Firestore y dirige a la confirmación con fecha y total reales', async () => {
    const { docs, pagar, sesiones } = entorno();
    for (const courseId of ['manicura', 'dual', 'poly']) {
        docs.set('presencial_courses/' + courseId, { ...curso, dates: '14-15 Marzo' });
        const res = await pagar({ courseId, price: 1 });
        assert.equal(res.status, 200);
        const sesion = sesiones.at(-1);
        assert.equal(sesion.line_items[0].price_data.unit_amount, curso.price);
        assert.equal(sesion.line_items[0].price_data.product_data.name, curso.title);
        assert.equal(sesion.metadata.courseId, courseId);
        assert.equal(sesion.metadata.bookingDate, curso.startDate);
        assert.match(sesion.metadata.dateText, /junio.*2099/);
        assert.equal(sesion.metadata.full_price, '800.00');
        assert.equal(sesion.success_url, 'https://example.org/checkout/success?session_id={CHECKOUT_SESSION_ID}');
        assert.equal(sesion.cancel_url, 'https://example.org/presencial');
    }
});

test('sin rol, pago completo verificado o ID de programa válido no se registra ni matricula', async () => {
    assert.equal((await entorno({ sinPermiso: true }).registrar(pago)).status, 403);
    const { registrar, docs, matriculas } = entorno();
    for (const datos of [
        { paymentType: 'reservation' }, { amountPaid: 24000 }, { paymentVerified: false }, { paymentVerified: 'true' },
        { paymentMethod: 'cash' }, { programId: '__proto__' }, { programId: 'otro' },
        { requestId: '' }, { bookingDate: '2027-02-30' }, { clientEmail: 'sin-correo' },
    ]) assert.equal((await registrar({ ...pago, ...datos })).status, 400);
    assert.equal(docs.size, 0);
    assert.equal(matriculas.length, 0);
});

test('los cinco programas usan el ID y título del catálogo, con una sola alta por operación', async () => {
    assert.equal(Object.keys(PROGRAMAS).length, 5);
    for (const [programId, programa] of Object.entries(PROGRAMAS)) {
        const { registrar, docs, matriculas, envios } = entorno();
        const solicitud = { ...pago, programId, serviceName: 'Título ajeno al programa' };
        const { orderId, processing } = await (await registrar(solicitud)).json();
        assert.equal(processing.access, 'complete');
        assert.equal(processing.email, 'sent');
        assert.equal((await (await registrar(solicitud)).json()).repeated, true);
        assert.equal((await registrar({ ...solicitud, clientEmail: 'otra@example.org' })).status, 409);
        assert.equal(docs.size, 2);
        assert.equal(docs.get('bookings/' + orderId).serviceName, programa.title);
        assert.equal(docs.get('orders/' + orderId).programId, programId);
        assert.equal(docs.get('orders/' + orderId).enrollment_status, 'complete');
        assert.equal(matriculas.length, 1);
        assert.deepEqual({ ...matriculas[0] }, { email: 'ana@example.org', nombre: 'Ana', programId, orderId });
        assert.equal(envios.length, 1);
        assert.equal(envios[0].idempotencyKey, orderId + '-confirmacion');
    }
});

test('un servicio libre puede bloquear una fecha sin dar acceso por coincidencia de nombre', async () => {
    const { registrar, docs, matriculas } = entorno();
    const servicio = { ...pago, paymentMethod: 'cash', programId: null, serviceName: PROGRAMAS['builder-gel'].title, bookingDate: curso.startDate };
    assert.equal((await registrar(servicio)).status, 200);
    assert.equal((await registrar({ ...servicio, requestId: 'otra-operacion' })).status, 409);
    assert.ok(docs.has('publicBookedDays/' + curso.startDate));
    assert.equal(docs.size, 3);
    assert.equal(matriculas.length, 0);
});

test('una clase grupal futura descuenta un solo cupo y la de marzo se rechaza también en administración', async () => {
    const { registrar, docs, matriculas } = entorno();
    const solicitud = { ...pago, programId: null, courseId: 'dual', serviceName: curso.title, bookingDate: curso.startDate };
    docs.set('presencial_courses/dual', { ...curso, startDate: '2026-03-14' });
    assert.equal((await registrar({ ...solicitud, bookingDate: '2026-03-14' })).status, 409);
    docs.set('presencial_courses/dual', curso);
    assert.equal((await registrar(solicitud)).status, 200);
    assert.equal((await registrar(solicitud)).status, 200);
    assert.equal((await registrar({ ...solicitud, requestId: 'sin-cupos' })).status, 409);
    assert.equal(docs.get('presencial_courses/dual').enrolled, 4);
    assert.equal(docs.has('publicBookedDays/' + curso.startDate), false);
    assert.equal(matriculas.length, 0);
});

test('si falla la matrícula, el comprobante o el registro de estado, el pago queda registrado una sola vez', async () => {
    for (const [opciones, acceso, correo] of [
        [{ alta: () => null }, 'review', 'sent'],
        [{ alta: () => { throw new Error('Fallo del alta'); } }, 'review', 'sent'],
        [{ alta: () => ({ correoEnviado: false }), sinCorreo: true }, 'email_pending', 'unavailable'],
        [{ fallaEnvio: true }, 'complete', 'review'],
        [{ fallaEstado: true }, 'complete', 'sent'],
    ]) {
        const { registrar, docs, matriculas, envios } = entorno(opciones);
        const resultado = await (await registrar(pago)).json();
        assert.equal(resultado.success, true);
        assert.equal(resultado.processing.access, acceso);
        assert.equal(resultado.processing.email, correo);
        assert.equal(resultado.processing.saveFailed, opciones.fallaEstado);
        const reintento = await (await registrar(pago)).json();
        assert.equal(reintento.repeated, true);
        assert.equal(reintento.processing.access, opciones.fallaEstado ? 'pending' : acceso);
        assert.equal(docs.get('orders/' + resultado.orderId).enrollment_status, reintento.processing.access);
        assert.equal(docs.size, 2);
        assert.equal(matriculas.length, 1);
        assert.equal(envios.length, opciones.sinCorreo ? 0 : 1);
    }
});
