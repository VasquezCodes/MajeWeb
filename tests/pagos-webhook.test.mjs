import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutAcademia, checkoutVip, programasPagados } from "../lib/pagos.mjs";
import { procesarPago } from "../lib/pagos-stripe.mjs";
import { registrarMatriculas } from "../lib/pagos-alta.mjs";

// Implementación mínima en memoria de las operaciones que usa cada transacción.
function base() {
  const docs = new Map();
  let secuencia = 0;
  function collection(ruta) {
    return { doc(id = String(++secuencia)) {
      const path = `${ruta}/${id}`;
      return {
        path, collection: sub => collection(`${path}/${sub}`),
        update: datos => docs.set(path, { ...docs.get(path), ...datos }),
      };
    } };
  }
  async function runTransaction(operacion) {
    const copia = new Map(docs);
    const get = ref => ({ exists: copia.has(ref.path), data: () => copia.get(ref.path) });
    const set = (ref, datos, opciones) => {
      const nuevo = { ...(opciones?.merge ? copia.get(ref.path) : {}), ...datos };
      if (datos.expiresAt instanceof Date) nuevo.expiresAt = { toDate: () => datos.expiresAt };
      copia.set(ref.path, nuevo);
    };
    const resultado = await operacion({
      get, getAll: (...refs) => refs.map(get), set,
      update: (ref, datos) => set(ref, datos, { merge: true }),
      create(ref, datos) {
        assert.equal(copia.has(ref.path), false, ref.path);
        set(ref, datos);
      },
    });
    for (const [path, valor] of copia) docs.set(path, valor);
    return resultado;
  }
  return { docs, collection, runTransaction };
}

function evento(checkout, cambios = {}, type = "checkout.session.completed") {
  const session = {
    id: "cs_pago", mode: "payment", payment_status: "paid", currency: "usd",
    customer_details: { email: "alumna@example.test", name: "Alumna" },
    amount_total: checkout.line_items.reduce((s, item) => s + item.price_data.unit_amount, 0),
    metadata: checkout.metadata, ...cambios,
  };
  return { type, data: { object: session } };
}

const vip = checkoutVip({ enlace: { plan: "online" } });
const academia = checkoutAcademia({
  cart: [{ id: "dual-system" }, { id: "pedicura-pro" }],
  bookingDates: { "dual-system": "2027-01-11", "pedicura-pro": "2027-01-16" },
}, "2026-12-28");

test("el evento sin pago no crea la orden ni bloquea la llegada del pago asíncrono", async () => {
  const db = base();
  let altas = 0;
  let confirmaciones = 0;
  const deps = {
    db, confirmar: () => confirmaciones++,
    conceder: () => { altas++; return { correoEnviado: true }; },
  };
  await procesarPago(evento(vip, { payment_status: "unpaid" }), deps);
  assert.equal(db.docs.size, 0);
  await procesarPago(evento(vip, {}, "checkout.session.async_payment_succeeded"), deps);
  await procesarPago(evento(vip), deps);
  assert.equal(altas, 1);
  assert.equal(confirmaciones, 1);
  const orden = db.docs.get("orders/cs_pago");
  assert.deepEqual(orden.program_ids, ["vip-online"]);
  assert.equal(orden.enrollment_status, "complete");
});

test("un fallo de bienvenida se reintenta sin repetir reservas, confirmación ni días de un paquete", async () => {
  const db = base();
  let intentos = 0;
  let confirmaciones = 0;
  const deps = {
    db, confirmar: () => confirmaciones++,
    async conceder({ session }) {
      intentos++;
      const cursos = programasPagados(session).map(id => ({ id, dias: 60 }));
      const { pendiente, recibo } = await registrarMatriculas({
        db, uid: "ana", orderId: session.id, cursos, elegirClave: intentos === 1,
      });
      assert.equal(pendiente.elegirClave, true);
      if (intentos === 1) throw new Error("Fallo temporal del correo");
      await recibo.update({ enviado: true });
      return { correoEnviado: true };
    },
  };
  const compra = evento(academia);
  await assert.rejects(procesarPago(compra, deps), /Fallo temporal/);
  const antes = db.docs.get("enrollments/ana_dual-system");
  assert.equal(db.docs.get("orders/cs_pago").enrollment_status, "pending");
  await procesarPago(compra, deps);
  await procesarPago(compra, deps);
  assert.equal(intentos, 2);
  const diasPublicos = [...db.docs].filter(([ruta]) => ruta.startsWith("publicBookedDays/"));
  assert.equal(diasPublicos.length, 2);
  for (const [, dia] of diasPublicos) assert.deepEqual(Object.keys(dia), ["bookedAt"]);
  assert.equal(confirmaciones, 1);
  assert.equal(db.docs.get("orders/cs_pago").enrollment_status, "complete");
  assert.equal([...db.docs.keys()].filter(k => k.startsWith("bookings/")).length, 2);
  assert.equal(db.docs.get("enrollments/ana_dual-system").expiresAt, antes.expiresAt);
  for (const id of ["dual-system", "pedicura-pro"]) {
    const registro = db.docs.get("enrollments/ana_" + id);
    assert.deepEqual(registro.orderIds, ["cs_pago"]);
    assert.equal(registro.expiresAt.toDate() - registro.startsAt, 60 * 86400000);
  }
});

test("renovar conserva progreso, materiales y días vigentes, un reintento no renueva", async () => {
  const db = base();
  const datos = { db, uid: "ana", cursos: [{ id: "vip-online", dias: 60 }], elegirClave: false };
  const ruta = "enrollments/ana_vip-online";
  await registrarMatriculas({ ...datos, orderId: "manual_1" });
  const anterior = db.docs.get(ruta);
  db.docs.set(ruta, { ...anterior, completados: ["1"], materials: ["guía"] });
  const solicitud = { ...datos, orderId: "manual_2" };
  const { recibo } = await registrarMatriculas(solicitud);
  await recibo.update({ enviado: true });
  assert.equal((await registrarMatriculas(solicitud)).pendiente, null);
  const nueva = db.docs.get(ruta);
  assert.deepEqual(nueva.orderIds, ["manual_1", "manual_2"]);
  assert.deepEqual(nueva.materials, ["guía"]);
  assert.deepEqual(nueva.completados, ["1"]);
  assert.equal(nueva.expiresAt.toDate() - anterior.expiresAt.toDate(), 60 * 86400000);
});

test("un envío en curso excluye al segundo aviso, un envío interrumpido se puede recuperar", async () => {
  const db = base();
  const compra = {
    db, uid: "ana", cursos: [{ id: "vip-online", dias: 60 }], orderId: "cs_compra",
    elegirClave: true, reservarEnvio: true,
  };
  const primero = await registrarMatriculas(compra);
  assert.equal(primero.pendiente.elegirClave, true);
  const segundo = await registrarMatriculas({ ...compra, elegirClave: false });
  assert.equal(segundo.pendiente.enCurso, true);
  await primero.recibo.update({ enviandoHasta: Date.now() - 1 });
  const recuperado = await registrarMatriculas({ ...compra, elegirClave: false });
  assert.equal(recuperado.pendiente.elegirClave, true);
  assert.deepEqual(db.docs.get("enrollments/ana_vip-online").orderIds, ["cs_compra"]);
});

test("una recuperación no cambia la alumna ni la compra de la orden registrada", async () => {
  const db = base();
  const deps = { db, confirmar: () => {}, conceder: () => ({ correoEnviado: false }) };
  await procesarPago(evento(vip), deps);
  assert.equal(db.docs.get("orders/cs_pago").enrollment_status, "email_pending");
  for (const otra of [evento(vip, { customer_details: { email: "otra@example.test" } }), evento(academia)]) {
    await assert.rejects(procesarPago(otra, deps), /no coincide/);
  }
  await procesarPago(evento(vip), { ...deps, conceder: () => ({ correoEnviado: true }) });
  assert.equal(db.docs.get("orders/cs_pago").enrollment_status, "complete");
});

test("dos pagos para el mismo día se revisan sin sustituir la reserva ni impedir el alta", async () => {
  const db = base();
  db.docs.set("publicBookedDays/2027-01-11", { orderId: "otra" });
  await procesarPago(evento(academia), {
    db, confirmar: orden => assert.equal(orden.booking_review, true), conceder: () => ({ correoEnviado: true }),
  });
  assert.equal(db.docs.get("publicBookedDays/2027-01-11").orderId, "otra");
  assert.equal(db.docs.get("orders/cs_pago").enrollment_status, "complete");
  assert.equal([...db.docs.keys()].some(k => k.startsWith("bookings/")), false);
});

test("los pagos antiguos, parciales, clases grupales y asesorías no abren el aula", async () => {
  const db = base();
  db.docs.set("presencial_courses/grupal", { enrolled: 4 });
  const deps = { db, confirmar: () => {}, conceder: () => assert.fail("Alta indebida") };
  const casos = [
    { type: "reserva_vip", program_id: "vip-online", plan: "online" },
    { type: "asesoria_express", program_id: "vip-online" },
    { type: "presencial_class", courseId: "grupal", courseTitle: "Grupo", bookingDate: "2027-01-30" },
    { payment_type: "full", course_ids: "builder-gel" },
    { ...vip.metadata, payment_type: "reservation" },
    { ...vip.metadata, remaining_balance: "1" },
  ];
  for (const [i, metadata] of casos.entries()) {
    const pago = evento(vip, { metadata, id: "cs_" + i });
    await procesarPago(pago, deps);
    await procesarPago(pago, deps);
  }
  assert.equal(db.docs.get("presencial_courses/grupal").enrolled, 5);
  assert.equal(db.docs.get("orders/cs_0").payment_type, "reservation");
  assert.equal(db.docs.get("orders/cs_5").enrollment_status, "review");
});
