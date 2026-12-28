import { compradorStripe, cotizarAcademia, esEventoDePago, fechaAcademia, PLANES, programasPagados } from "./pagos.mjs";

const centavos = valor => Math.round(Number(valor || 0) * 100);

// Estos campos también aparecen en las órdenes anteriores al aula. Se conservan para
// el historial de reservas, pero nunca se usan como prueba de que corresponde un alta.
function resumenAnterior(m) {
  const ids = m.course_ids.split(",");
  const titulos = m.course_titles?.split("|");
  const precios = (m.full_prices || m.prices)?.split(",");
  const anticipos = m.reservation_amounts?.split(",");
  const saldos = m.remaining?.split(",");
  return ids.map((id, i) => ({
    id, title: titulos?.[i] || "Mentoría", price: Number(precios?.[i] || 0),
    ...(m.payment_type === "reservation" && {
      reservation_paid: Number(anticipos?.[i] || m.reservation_amount || 0),
      remaining_balance: Number(saldos?.[i] || 0),
    }),
  }));
}

function fechasDeOrden(m, cursos) {
  let compacto = m.booking_dates || "";
  if (!compacto) {
    for (let i = 0; m[`dates_${i}`]; i++) compacto += m[`dates_${i}`];
  }
  const fechas = Object.fromEntries(compacto.split("|").map(par => par.split(":")));
  const dias = cursos.map(c => fechas[c.id]);
  if (dias.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d)) || new Set(dias).size !== dias.length) return null;
  return Object.fromEntries(cursos.map(c => [c.id, fechas[c.id]]));
}

function ordenDeSesion(event) {
  const s = event.data.object;
  const m = s.metadata || {};
  const ids = programasPagados(s);
  const esAula = m.type === "vip" || m.type === "academia";
  let resumen = null;
  let fechas = null;
  let paquete = null;
  let producto;
  if (m.type === "presencial_class") {
    if (!m.courseId || m.courseId.includes("/")) return null;
    producto = m.courseTitle || "Clase presencial";
    resumen = [{
      id: m.courseId, title: producto, price: s.amount_total / 100, quantity: 1,
      full_price: Number(m.full_price) || s.amount_total / 100,
      dateText: m.dateText || "", bookingDate: m.bookingDate || null,
    }];
    fechas = { [m.courseId]: m.bookingDate || null };
  } else if (m.type === "asesoria_express") {
    producto = "Asesoría Express con Mariajesus";
  } else if (m.type === "reserva_vip") {
    producto = "Reserva VIP";
  } else if (m.type === "vip" && ids.length) {
    producto = PLANES[m.plan].titulo;
    resumen = [{ id: ids[0], title: producto, price: s.amount_total / 100, quantity: 1 }];
  } else if (m.type === "academia" && ids.length) {
    const fecha = s.created ? fechaAcademia(new Date(s.created * 1000)) : "";
    const { finalCart, packageType, discount } = cotizarAcademia(ids.map(id => ({ id })), fecha);
    resumen = finalCart.map(({ id, title, price, quantity }) => ({ id, title, price, quantity }));
    fechas = fechasDeOrden(m, resumen);
    if (packageType) paquete = { type: packageType, discount };
  } else if (!m.type && m.course_ids && ["reservation", "full"].includes(m.payment_type)) {
    resumen = resumenAnterior(m);
    fechas = fechasDeOrden(m, resumen);
  } else if (esAula) {
    producto = "Pago para revisar";
  } else {
    return null;
  }

  const items = producto
    ? [{ name: producto, quantity: 1, amount_total: s.amount_total, currency: s.currency }]
    : resumen.map(curso => ({
      name: curso.title, quantity: 1, currency: s.currency,
      amount_total: centavos(curso.reservation_paid ?? curso.price),
    }));

  return {
    stripe_id: s.id, type: event.type, checkout_type: m.type || "legacy",
    amount_total: s.amount_total, currency: s.currency, buyer: compradorStripe(s), items,
    cart_summary: resumen, booking_dates: fechas, package_info: paquete,
    payment_type: m.type === "reserva_vip" ? "reservation" : m.payment_type || "full",
    status: "paid", createdAt: new Date(), source: "stripe-webhook",
    program_ids: ids,
    enrollment_status: ids.length ? "pending" : esAula ? "review" : "not_applicable",
    booking_review: m.type === "academia" && !fechas,
  };
}

async function reservar(tx, db, orden) {
  const { stripe_id: orderId, cart_summary: cursos, booking_dates: fechas, currency, buyer, payment_type: paymentType } = orden;
  if (!cursos || !fechas) return null;
  const reservas = db.collection("bookings");
  if (orden.checkout_type === "presencial_class") {
    const [curso] = cursos;
    const ref = db.collection("presencial_courses").doc(curso.id);
    const grupo = await tx.get(ref);
    if (!grupo.exists) {
      orden.booking_review = true;
      return null;
    }
    const datos = grupo.data();
    tx.update(ref, { enrolled: Number(datos.enrolled || 0) + 1 });
    tx.create(reservas.doc(), {
      orderId, userId: buyer.email || "guest", clientName: buyer.name, clientEmail: buyer.email,
      clientPhone: buyer.phone, serviceId: curso.id, serviceName: `Clase Grupal: ${curso.title}`,
      bookingDate: curso.bookingDate, dateText: curso.dateText, status: "paid", createdAt: orden.createdAt,
      amount: orden.amount_total, price: centavos(curso.full_price), pricePaid: orden.amount_total,
      paymentType, currency, source: "stripe-webhook",
    });
    return datos.whatsappGroupUrl || null;
  }

  const dias = cursos.map(c => db.collection("publicBookedDays").doc(fechas[c.id]));
  const ocupados = await tx.getAll(...dias);
  // El día puede haberse ocupado mientras se completaba Stripe. Se conserva el pago
  // y el acceso, se avisa a ambas partes y jamás se sobrescribe otra reserva.
  if (ocupados.some(d => d.exists)) {
    orden.booking_review = true;
    return null;
  }
  for (const [i, curso] of cursos.entries()) {
    tx.create(reservas.doc(), {
      orderId, serviceId: curso.id, serviceName: curso.title, bookingDate: fechas[curso.id],
      price: centavos(curso.price), pricePaid: centavos(curso.reservation_paid ?? curso.price),
      paymentType, currency, buyer, status: paymentType === "reservation" ? "reserved" : "paid",
      createdAt: orden.createdAt,
    });
    // La web solo necesita conocer la fecha ocupada, nunca el ID privado de Stripe.
    tx.create(dias[i], { bookedAt: orden.createdAt });
  }
  return null;
}

// La orden y sus reservas se confirman juntas. Si falla Auth, una matrícula o
// Resend, el siguiente evento retoma el alta con el mismo ID de sesión.
export async function procesarPago(event, { db, conceder, confirmar }) {
  if (!esEventoDePago(event)) return { ignored: true };
  const session = event.data.object;
  const orden = ordenDeSesion(event);
  if (!orden) return { ignored: true };
  const ref = db.collection("orders").doc(session.id);
  const resultado = await db.runTransaction(async tx => {
    const existente = await tx.get(ref);
    if (existente.exists) return { duplicada: true, datos: existente.data() };
    const datos = { ...orden };
    const grupo = await reservar(tx, db, datos);
    tx.create(ref, datos);
    return { duplicada: false, datos, grupo };
  });

  const { duplicada, datos, grupo } = resultado;
  if (!duplicada) await confirmar(datos, session.metadata, grupo);
  if (["pending", "email_pending"].includes(datos.enrollment_status)) {
    await completarAlta({ ref, datos, session, conceder });
  }
  return { duplicated: duplicada };
}

// También se usa en la recuperación manual. Ni el correo ni los programas se
// pueden sustituir al volver a ejecutar una sesión registrada.
export async function completarAlta({ ref, datos, session, conceder }) {
  const ids = programasPagados(session);
  if (!ids.length || datos?.source !== "stripe-webhook" || datos.status !== "paid" ||
      datos.stripe_id !== session.id || datos.buyer.email !== compradorStripe(session).email ||
      datos.program_ids?.join(",") !== ids.join(",") || datos.amount_total !== session.amount_total ||
      datos.currency !== session.currency) {
    throw new Error("La sesión no coincide con una orden confirmada del aula.");
  }
  if (datos.enrollment_status === "complete") return { correoEnviado: true };
  const alta = await conceder({ session });
  if (!alta) throw new Error("La orden requiere revisar la matrícula.");
  if (!alta.enCurso) await ref.update({ enrollment_status: alta.correoEnviado ? "complete" : "email_pending" });
  return alta;
}
