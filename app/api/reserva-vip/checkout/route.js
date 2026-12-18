// app/api/reserva-vip/checkout/route.js
// Crea la sesión de Stripe para la reserva VIP. El importe sale de lib/pagos.mjs, nunca del navegador.
import { NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { resolverReserva, conComisionCuotas, COMISION_CUOTAS_PORCENTAJE } from "@/lib/pagos.mjs";

export async function POST(req) {
  const { enlace = {}, cuotas = false } = await req.json().catch(() => ({}));
  const reserva = resolverReserva(enlace, process.env.RESERVA_VIP_SECRET);
  if (!reserva) {
    return NextResponse.json({ error: "Este enlace de pago no es válido. Pídele a Mariajesus uno nuevo." }, { status: 400 });
  }

  const centavos = cuotas ? conComisionCuotas(reserva.centavos) : reserva.centavos;
  const origin = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const volver = new URLSearchParams(Object.entries(enlace).filter(([, v]) => typeof v === "string"));

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      // En cuotas solo Klarna/Afterpay (con comisión); al contado, tarjeta (incluye Apple Pay y Google Pay).
      payment_method_types: cuotas ? ["klarna", "afterpay_clearpay"] : ["card"],
      // Sin Link: ofrece "Klarna powered by Link" y se saltaría la comisión de cuotas.
      ...(cuotas ? {} : { wallet_options: { link: { display: "never" } } }),
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: centavos,
          product_data: {
            name: `Reserva: ${reserva.titulo}`,
            description: cuotas ? `Incluye ${COMISION_CUOTAS_PORCENTAJE} % de comisión por pago en cuotas.` : undefined,
          },
        },
      }],
      metadata: {
        type: "reserva_vip",
        plan: reserva.plan,
        monto_personalizado: String(reserva.personalizado),
        reserva_centavos: String(reserva.centavos),
        cuotas: String(Boolean(cuotas)),
      },
      phone_number_collection: { enabled: true },
      custom_fields: [{ key: "customer_name", label: { type: "custom", custom: "Nombre completo" }, type: "text" }],
      locale: "es",
      success_url: `${origin}/reserva-vip?pagado=1`,
      cancel_url: `${origin}/reserva-vip?${volver}`,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Error creando checkout de reserva VIP:", err);
    return NextResponse.json({ error: "No se pudo iniciar el pago. Inténtalo de nuevo en unos minutos." }, { status: 500 });
  }
}
