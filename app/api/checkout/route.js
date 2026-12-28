import { NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { adminDb } from "@/lib/firebaseAdmin";
import { checkoutAcademia, diasDeGrupo, pagoConfirmado, programasPagados, PLANES, CURSOS } from "@/lib/pagos.mjs";

export async function POST(req) {
  const datos = await req.json().catch(() => null);
  const checkout = checkoutAcademia(datos);
  if (!checkout) {
    return NextResponse.json({
      error: "Revisa las mentorías. Elige una fecha disponible y diferente para cada una, con al menos 14 días de anticipación.",
    }, { status: 400 });
  }

  const total = checkout.line_items.reduce((suma, item) => suma + item.price_data.unit_amount, 0);
  if (datos.totalCentavos !== undefined && datos.totalCentavos !== total) {
    return NextResponse.json({ error: "El precio cambió. Actualiza la página y revisa el total." }, { status: 409 });
  }

  try {
    const fechas = Object.values(datos.bookingDates);
    const [dias, grupos] = await Promise.all([
      adminDb.getAll(...fechas.map((fecha) => adminDb.collection("publicBookedDays").doc(fecha))),
      adminDb.collection("presencial_courses").select("startDate").get(),
    ]);
    const clases = new Set(grupos.docs.flatMap((doc) => diasDeGrupo(doc.data().startDate)));
    if (dias.some((dia) => dia.exists || clases.has(dia.id))) {
      return NextResponse.json({ error: "Una fecha ya está ocupada. Actualiza la página para elegir otra." }, { status: 409 });
    }

    const origin = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ...checkout,
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout/cancel`,
      payment_method_types: ["card", "cashapp", "affirm", "afterpay_clearpay", "klarna"],
      phone_number_collection: { enabled: true },
      custom_fields: [{ key: "customer_name", label: { type: "custom", custom: "Nombre completo" }, type: "text" }],
      billing_address_collection: "required",
      locale: "es",
    });
    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error("Error creando checkout de academia:", err.message);
    return NextResponse.json({ error: "No se pudo iniciar el pago. Inténtalo de nuevo." }, { status: 500 });
  }
}

// La página de retorno solo muestra el estado. Toda matrícula se procesa en el webhook firmado.
export async function GET(req) {
  const sessionId = new URL(req.url).searchParams.get("session_id");
  if (!/^cs_[a-zA-Z0-9_]{1,250}$/.test(sessionId || "")) {
    return NextResponse.json({ error: "Sesión no válida." }, { status: 400 });
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const m = session.metadata || {};
    const pagado = pagoConfirmado(session);
    const programas = programasPagados(session);
    const cursos = programas.map(id => ({
      id,
      title: m.type === "vip" ? PLANES[m.plan].titulo : CURSOS[id].title,
    }));
    return NextResponse.json({
      status: session.status,
      payment_status: session.payment_status,
      paid: pagado,
      payment_type: m.payment_type,
      type: m.type,
      amount_total: session.amount_total,
      currency: session.currency,
      cart_summary: cursos,
      course_title: m.courseTitle,
      date_text: m.dateText || m.bookingDate,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    console.error("Error recuperando checkout:", err.code);
    return NextResponse.json({ error: "No pudimos verificar tu pago." }, { status: 500 });
  }
}
