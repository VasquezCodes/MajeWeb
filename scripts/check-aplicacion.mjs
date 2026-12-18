// Comprobación rápida de la validación del formulario de aplicación.
// Uso: node scripts/check-aplicacion.mjs
import assert from "node:assert/strict";
import { validarAplicacion, PROGRAMAS_APLICACION, EXPERIENCIA_PRINCIPIANTE } from "../lib/aplicacion.js";

const base = {
  nombre: "  Ana Pérez ",
  whatsapp: "+1 321 555 0101",
  email: "",
  programa: PROGRAMAS_APLICACION[0],
  experiencia: "3 a 5 años",
};

const ok = validarAplicacion(base);
assert.equal(ok.ok, true);
assert.equal(ok.data.nombre, "Ana Pérez");

assert.equal(validarAplicacion(null).ok, false);
assert.equal(validarAplicacion({ ...base, whatsapp: "123" }).ok, false);
assert.equal(validarAplicacion({ ...base, email: "no-es-correo" }).ok, false);
assert.equal(validarAplicacion({ ...base, programa: "Marketing presencial" }).ok, false);
assert.equal(validarAplicacion({ ...base, experiencia: "10 años" }).ok, false);
assert.equal(validarAplicacion({ ...base, experiencia: EXPERIENCIA_PRINCIPIANTE }).ok, false);

console.log("validarAplicacion: ok");
