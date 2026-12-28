import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkoutAcademia, checkoutVip, cotizarAcademia, diasDeGrupo, esEventoDePago, fechaAcademia,
  programasPagados, resolverReserva,
} from "../lib/pagos.mjs";

const hoy = "2026-12-28";
const ids = ["builder-gel", "dual-system", "pedicura-pro"];
const fechas = ["2027-01-11", "2027-01-16", "2027-01-17"];
function carrito(n) {
  const cart = ids.slice(0, n).map(id => ({ id, quantity: 1 }));
  const bookingDates = Object.fromEntries(cart.map(({ id }, i) => [id, fechas[i]]));
  return { cart, bookingDates };
}

function sesion(checkout, cambios) {
  return {
    id: "cs_test_1", mode: "payment", payment_status: "paid", currency: "usd",
    created: Date.parse(hoy + "T12:00:00Z") / 1000,
    amount_total: checkout.line_items.reduce((n, item) => n + item.price_data.unit_amount * item.quantity, 0),
    metadata: checkout.metadata, ...cambios,
  };
}

test("VIP cobra el total por cada plan sin recargo ni cambio de programa en cuotas", () => {
  assert.equal(resolverReserva().centavos, 69700);
  for (const [plan, total] of [["online", 69700], ["presencial", 179700]]) {
    for (const cuotas of [false, true]) {
      const checkout = checkoutVip({ enlace: { plan }, cuotas });
      assert.equal(sesion(checkout).amount_total, total);
      assert.deepEqual(checkout.metadata, {
        type: "vip", plan, payment_type: "full", program_id: "vip-" + plan, cuotas: String(cuotas),
      });
      assert.deepEqual(checkout.payment_method_types, cuotas ? ["klarna", "afterpay_clearpay"] : ["card"]);
      assert.deepEqual(programasPagados(sesion(checkout)), ["vip-" + plan]);
    }
  }
});

test("los enlaces de anticipo, firmas antiguas y consultas ambiguas no inician un pago", () => {
  for (const enlace of [null, "", [], { plan: ["online"] }, { plan: "toString" }, { plan: "__proto__" },
    { monto: "697", f: "firma" }, { monto: "" }, { f: null }, { pagado: "1" }, { plan: "otro" }]) {
    assert.equal(resolverReserva(enlace), null);
    assert.equal(checkoutVip({ enlace }), null);
  }
  for (const datos of [null, {}, { enlace: {}, cuotas: "false" }, { enlace: {}, monto: 1 }]) {
    assert.equal(checkoutVip(datos), null);
  }
});

test("la academia calcula las tres combinaciones con descuentos exactos en centavos", () => {
  for (const [n, total, paquete] of [[1, 119700], [2, 203490, "GOLD|15"], [3, 287280, "PLATINUM|20"]]) {
    const datos = carrito(n);
    const checkout = checkoutAcademia(datos, hoy);
    assert.equal(cotizarAcademia(datos.cart, hoy).totalCentavos, total);
    assert.equal(sesion(checkout).amount_total, total);
    assert.equal(checkout.metadata.package, paquete);
    assert.equal(checkout.metadata.type, "academia");
    assert.equal(checkout.metadata.payment_type, "full");
    assert.deepEqual(programasPagados(sesion(checkout)), ids.slice(0, n));
  }
});

test("precio, título, formato, descuento y descripción del navegador no llegan a Stripe", () => {
  const datos = carrito(2);
  const esperado = checkoutAcademia(datos, hoy);
  Object.assign(datos.cart[0], { price: 0, title: "otro", format: "otro", description: "otro", imageUrl: "otra" });
  datos.packageInfo = { type: "falso", discount: 100 };
  assert.deepEqual(checkoutAcademia(datos, hoy), esperado);
});

test("Black Friday usa la fecha de creación en Florida y no se suma al descuento de paquete", () => {
  const datos = carrito(2);
  for (const [instante, promocion] of [
    ["2026-11-28T04:59Z", false], ["2026-11-28T05:00Z", true],
    ["2026-12-02T04:59Z", true], ["2026-12-02T05:00Z", false],
  ]) {
    const checkout = checkoutAcademia(datos, fechaAcademia(new Date(instante)));
    const compra = sesion(checkout, { created: Date.parse(instante) / 1000 });
    assert.equal(compra.amount_total, promocion ? 191520 : 203490);
    assert.equal(compra.metadata.package, promocion ? "BLACK FRIDAY|20" : "GOLD|15");
    assert.deepEqual(programasPagados(compra), ids.slice(0, 2));
  }
});

test("rechaza cursos repetidos, ajenos o sin identificador y cantidades distintas de una", () => {
  const datos = carrito(1);
  for (const cart of [null, [], {}, [null], [{}], [{ id: [ids[0]] }], [{ id: "__proto__" }], [{ id: "vip-online" }],
    [datos.cart[0], datos.cart[0]], ...[null, "1", 0, 2, -1, 0.5].map(quantity => [{ id: ids[0], quantity }])]) {
    assert.equal(cotizarAcademia(cart, hoy), null);
    assert.equal(checkoutAcademia({ ...datos, cart }, hoy), null);
  }
});

test("fechas únicas y válidas, mínimo 14 días, solo sábado, domingo o lunes", () => {
  const datos = carrito(2);
  for (const bookingDates of [null, {}, [], { ...datos.bookingDates, extra: fechas[2] },
    ...[fechas[1], "", "2027-01-10", "2027-01-12", "2027-02-29", "2027-01-11|x:y", [fechas[0]]]
      .map(dia => ({ ...datos.bookingDates, [ids[0]]: dia }))]) {
    assert.equal(checkoutAcademia({ ...datos, bookingDates }, hoy), null);
  }
  assert.deepEqual(diasDeGrupo("2026-12-31"), ["2026-12-31", "2027-01-01"]);
});

test("solo los dos eventos de checkout pagados pueden activar el pedido", () => {
  const compra = sesion(checkoutVip({ enlace: {} }));
  const evento = (type, cambios) => ({ type, data: { object: { ...compra, ...cambios } } });
  for (const type of ["checkout.session.completed", "checkout.session.async_payment_succeeded"]) {
    assert.equal(esEventoDePago(evento(type)), true);
    for (const cambios of [{ mode: "setup" }, { status: "open" }, { payment_status: "unpaid" },
      { payment_status: "no_payment_required" }, { amount_total: 0 }, { id: "" }]) {
      assert.equal(esEventoDePago(evento(type, cambios)), false);
      assert.deepEqual(programasPagados({ ...compra, ...cambios }), []);
    }
  }
  assert.equal(esEventoDePago(evento("checkout.session.async_payment_failed")), false);
});

test("sin alta ante anticipos, deuda, productos ajenos o discrepancias de importe o programa", () => {
  const vip = sesion(checkoutVip({ enlace: {} }));
  const academia = sesion(checkoutAcademia(carrito(1), hoy));
  for (const compra of [vip, academia]) {
    assert.deepEqual(programasPagados({ ...compra, currency: "eur" }), []);
    assert.deepEqual(programasPagados({ ...compra, amount_total: compra.amount_total - 1 }), []);
    for (const cambio of [{ type: "presencial_class" }, { type: "asesoria_express" }, { type: "reserva_vip" },
      { type: undefined }, { payment_type: undefined }, { payment_type: "reservation" }, { payment_type: "debt" },
      { remaining_balance: "1" }, { remaining: "20" }, { monto_personalizado: "true" },
      { program_id: "vip-presencial" }, { course_ids: "builder-gel,builder-gel" }]) {
      assert.deepEqual(programasPagados({ ...compra, metadata: { ...compra.metadata, ...cambio } }), []);
    }
  }
  assert.deepEqual(programasPagados({ ...academia, metadata: { ...academia.metadata, prices: "1" } }), []);
  assert.deepEqual(programasPagados({ ...vip, metadata: { ...vip.metadata, plan: "presencial" } }), []);
});
