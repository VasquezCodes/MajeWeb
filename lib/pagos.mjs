import { esFechaValida, hoyEnOrlando as fechaAcademia } from './presencial.js';

export { fechaAcademia };

// Precios en centavos de USD. La vista previa y el servidor usan el mismo catálogo.
export const PLANES = {
  online: { titulo: "Ruta VIP Online", totalCentavos: 69700, programId: "vip-online" },
  presencial: { titulo: "Método VIP Presencial", totalCentavos: 179700, programId: "vip-presencial" },
};
export const PLAN_POR_DEFECTO = "online";
export const ASESORIA_EXPRESS_CENTAVOS = 9700;

export const formatoUSD = (centavos) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: centavos % 100 ? 2 : 0 }).format(centavos / 100);

const esObjeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);

// Un enlace antiguo con monto/firma nunca se convierte silenciosamente en una compra completa.
export function resolverReserva(enlace = {}) {
  if (!esObjeto(enlace) || Object.keys(enlace).some((clave) => clave !== "plan")) return null;
  const { plan = PLAN_POR_DEFECTO } = enlace;
  if (typeof plan !== "string" || !Object.hasOwn(PLANES, plan)) return null;
  const { titulo, totalCentavos, programId } = PLANES[plan];
  return { plan, titulo, centavos: totalCentavos, programId };
}

export function checkoutVip(datos) {
  if (!esObjeto(datos) || !esObjeto(datos.enlace) ||
      Object.keys(datos).some((clave) => !["enlace", "cuotas"].includes(clave))) return null;
  const { enlace, cuotas = false } = datos;
  const vip = resolverReserva(enlace);
  if (!vip || typeof cuotas !== "boolean") return null;
  return {
    payment_method_types: cuotas ? ["klarna", "afterpay_clearpay"] : ["card"],
    line_items: [{
      quantity: 1,
      price_data: { currency: "usd", unit_amount: vip.centavos, product_data: { name: vip.titulo } },
    }],
    metadata: {
      type: "vip", payment_type: "full", plan: vip.plan, program_id: vip.programId, cuotas: String(cuotas),
    },
  };
}

export const CURSOS = {
  "builder-gel": { title: "MANICURA RUSA & BUILDER GEL", centavos: 119700 },
  "dual-system": { title: "SISTEMA DUAL PRO", centavos: 119700 },
  "pedicura-pro": { title: "PEDICURA PRO", centavos: 119700 },
};

export function sumarDias(fecha, dias) {
  const dia = new Date(fecha + "T00:00:00Z");
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

export function esDiaDeMentoria(fecha, minimo) {
  return esFechaValida(fecha) && fecha >= minimo && [0, 1, 6].includes(new Date(fecha).getUTCDay());
}

export function diasDeGrupo(inicio) {
  if (!esFechaValida(inicio)) return [];
  return [inicio, sumarDias(inicio, 1)];
}

// Promoción anual de la academia del 28 de noviembre al 1 de diciembre, sin acumular.
export function esBlackFriday(fecha) {
  const mesDia = fecha.slice(5);
  return mesDia >= "11-28" && mesDia <= "12-01";
}

export function cotizarAcademia(cart, fecha = fechaAcademia()) {
  if (!Array.isArray(cart) || !cart.length || cart.length > Object.keys(CURSOS).length) return null;
  const ids = new Set();
  for (const item of cart) {
    if (!esObjeto(item) || typeof item.id !== "string" || !Object.hasOwn(CURSOS, item.id) ||
        ids.has(item.id) || (item.quantity !== undefined && item.quantity !== 1)) return null;
    ids.add(item.id);
  }

  const [packageType, discount] = esBlackFriday(fecha) ? ["BLACK FRIDAY", 20]
    : ids.size === 3 ? ["PLATINUM", 20] : ids.size === 2 ? ["GOLD", 15] : [null, 0];
  const finalCart = Array.from(ids, (id) => {
    const curso = CURSOS[id];
    const centavos = Math.round(curso.centavos * (100 - discount) / 100);
    return { id, title: curso.title, centavos, price: centavos / 100, quantity: 1 };
  });
  const totalCentavos = finalCart.reduce((total, item) => total + item.centavos, 0);
  return { finalCart, totalCentavos, packageType, discount };
}

export function checkoutAcademia(datos, fecha = fechaAcademia()) {
  if (!esObjeto(datos)) return null;
  const { cart, bookingDates } = datos;
  const cotizacion = cotizarAcademia(cart, fecha);
  if (!cotizacion || !esObjeto(bookingDates) || Object.keys(bookingDates).length !== cart.length) return null;
  const { finalCart, packageType, discount } = cotizacion;
  const minimo = sumarDias(fecha, 14);
  const fechas = finalCart.map(({ id }) => bookingDates[id]);
  if (new Set(fechas).size !== cart.length || fechas.some((dia) => !esDiaDeMentoria(dia, minimo))) return null;

  return {
    line_items: finalCart.map(({ id, title, centavos }) => ({
      price_data: {
        currency: "usd", unit_amount: centavos,
        product_data: { name: title, metadata: { id, format: "Método VIP Presencial" } },
      },
      quantity: 1,
    })),
    metadata: {
      type: "academia",
      payment_type: "full",
      total_items: String(finalCart.length),
      course_ids: finalCart.map((item) => item.id).join(","),
      course_titles: finalCart.map((item) => item.title).join("|"),
      prices: finalCart.map((item) => item.price).join(","),
      booking_dates: finalCart.map(({ id }) => `${id}:${bookingDates[id]}`).join("|"),
      ...(packageType && { package: `${packageType}|${discount}` }),
    },
  };
}

export function pagoConfirmado(session) {
  return !!session?.id && session.mode === "payment" && session.payment_status === "paid" &&
    (!session.status || session.status === "complete") &&
    Number.isSafeInteger(session.amount_total) && session.amount_total > 0;
}

export function esEventoDePago(event) {
  return ["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event?.type)
    && pagoConfirmado(event.data?.object);
}

export function compradorStripe(session) {
  const datos = session.customer_details;
  return {
    email: datos?.email || session.customer_email || "",
    name: session.custom_fields?.find(c => c.key === "customer_name")?.text?.value || datos?.name || "",
    phone: datos?.phone || "",
  };
}

// Solo las sesiones de los dos checkouts nuevos pueden abrir el aula. Las compras
// históricas mezclaban anticipos y carritos cuyo precio llegaba del navegador.
export function programasPagados(session) {
  const m = session?.metadata;
  if (!pagoConfirmado(session) || session.currency !== "usd" || m?.payment_type !== "full") return [];
  // Cualquier campo de anticipo, deuda u otro producto deja el pago para revisión.
  const soloCampos = permitidos => Object.keys(m).every(key => permitidos.includes(key));
  if (m.type === "vip" && typeof m.plan === "string" &&
      soloCampos(["type", "payment_type", "plan", "program_id", "cuotas"])) {
    const vip = resolverReserva({ plan: m.plan });
    return vip && vip.programId === m.program_id && vip.centavos === session.amount_total ? [vip.programId] : [];
  }
  if (m.type !== "academia" || typeof m.course_ids !== "string" ||
      !soloCampos(["type", "payment_type", "course_ids", "course_titles", "total_items", "prices", "package", "booking_dates"])) return [];
  // En pagos diferidos cuenta la fecha de creación de la sesión, no la de cobro.
  const fecha = session.created ? fechaAcademia(new Date(session.created * 1000)) : "";
  const cart = m.course_ids.split(",").map((id) => ({ id }));
  const cotizacion = cotizarAcademia(cart, fecha);
  if (!cotizacion || cotizacion.totalCentavos !== session.amount_total) return [];
  const { finalCart, packageType, discount } = cotizacion;
  if (m.total_items !== undefined && m.total_items !== String(finalCart.length)) return [];
  if (m.prices !== undefined && m.prices !== finalCart.map((item) => item.price).join(",")) return [];
  if (m.package !== undefined && m.package !== `${packageType}|${discount}`) return [];
  return finalCart.map((item) => item.id);
}
