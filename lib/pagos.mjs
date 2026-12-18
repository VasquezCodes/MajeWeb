// lib/pagos.mjs
// Importes de la reserva VIP y la Asesoría Express. Todo se calcula aquí, en el servidor:
// el navegador solo dice qué enlace abrió y si quiere pagar en cuotas.
import { createHmac, timingSafeEqual } from "node:crypto";

// Precios totales de referencia (centavos USD). La reserva es un porcentaje del total.
export const PLANES = {
  online: { titulo: "Ruta VIP Online", totalCentavos: 69700 },
  presencial: { titulo: "Método VIP Presencial", totalCentavos: 179700 },
};
export const PLAN_POR_DEFECTO = "online";
export const RESERVA_PORCENTAJE = 20;
export const COMISION_CUOTAS_PORCENTAJE = 6; // Klarna y Afterpay
export const ASESORIA_EXPRESS_CENTAVOS = 9700;

const MONTO_MIN_CENTAVOS = 100;
const MONTO_MAX_CENTAVOS = 1000000;

const porcentaje = (centavos, pct) => Math.round((centavos * pct) / 100);

export const conComisionCuotas = (centavos) =>
  centavos + porcentaje(centavos, COMISION_CUOTAS_PORCENTAJE);

// "350" o "350.5" → 35050. Devuelve null si no es un monto válido.
export function parsearMonto(texto) {
  if (typeof texto !== "string" || !/^\d{1,6}(\.\d{1,2})?$/.test(texto)) return null;
  const centavos = Math.round(Number(texto) * 100);
  return centavos >= MONTO_MIN_CENTAVOS && centavos <= MONTO_MAX_CENTAVOS ? centavos : null;
}

function firma(plan, centavos, secreto) {
  return createHmac("sha256", secreto).update(`${plan}:${centavos}`).digest("base64url").slice(0, 22);
}

// Enlace con monto personalizado: la firma impide cambiar el monto o el plan a mano.
export function crearEnlaceMonto({ base, plan, monto, secreto }) {
  const centavos = parsearMonto(monto);
  if (!Object.hasOwn(PLANES, plan) || centavos === null) return null;
  const params = new URLSearchParams({ plan, monto: (centavos / 100).toFixed(2), f: firma(plan, centavos, secreto) });
  return `${base}/reserva-vip?${params}`;
}

/**
 * Traduce los parámetros del enlace en la reserva a cobrar, o null si el enlace no es válido.
 * Sin `monto`: precio fijo (el % de reserva del total del plan). Con `monto`: exige firma válida.
 */
export function resolverReserva({ plan = PLAN_POR_DEFECTO, monto, f } = {}, secreto) {
  if (!Object.hasOwn(PLANES, plan)) return null;
  const datosPlan = PLANES[plan];

  if (monto === undefined) {
    return { plan, titulo: datosPlan.titulo, centavos: porcentaje(datosPlan.totalCentavos, RESERVA_PORCENTAJE), personalizado: false };
  }

  const centavos = parsearMonto(monto);
  if (centavos === null || !secreto || typeof f !== "string") return null;
  const esperada = Buffer.from(firma(plan, centavos, secreto));
  const recibida = Buffer.from(f);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;
  return { plan, titulo: datosPlan.titulo, centavos, personalizado: true };
}

export const formatoUSD = (centavos) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: centavos % 100 ? 2 : 0 }).format(centavos / 100);
