// tests/pagos.test.mjs
// Importes de la reserva VIP: no necesita servidor. Ejecutar con: node --test tests/pagos.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolverReserva, crearEnlaceMonto, conComisionCuotas, parsearMonto } from "../lib/pagos.mjs";

const SECRETO = "secreto-de-prueba";
const paramsDe = (url) => Object.fromEntries(new URL(url).searchParams);

test("precio fijo: 20 % del total del plan", () => {
  assert.equal(resolverReserva({}, SECRETO).centavos, 13940);
  assert.equal(resolverReserva({ plan: "presencial" }, SECRETO).centavos, 35940);
  assert.equal(resolverReserva({ plan: "otro" }, SECRETO), null);
  assert.equal(resolverReserva({ plan: "__proto__" }, SECRETO), null);
});

test("monto personalizado: vale con firma y no se puede cambiar a mano", () => {
  const params = paramsDe(crearEnlaceMonto({ base: "https://x.com", plan: "presencial", monto: "350", secreto: SECRETO }));
  assert.equal(resolverReserva(params, SECRETO).centavos, 35000);
  assert.equal(resolverReserva({ ...params, monto: "1.00" }, SECRETO), null);
  assert.equal(resolverReserva({ ...params, plan: "online" }, SECRETO), null);
  assert.equal(resolverReserva({ ...params, f: undefined }, SECRETO), null);
  assert.equal(resolverReserva(params, "otro-secreto"), null);
  assert.equal(resolverReserva(params, undefined), null);
});

test("cuotas: suma el 6 %", () => {
  assert.equal(conComisionCuotas(13940), 14776);
  assert.equal(conComisionCuotas(35000), 37100);
});

test("montos inválidos", () => {
  for (const m of ["0", "-5", "abc", "1e3", "10.999", "", "0.50"]) assert.equal(parsearMonto(m), null, m);
  assert.equal(parsearMonto("350.5"), 35050);
});
