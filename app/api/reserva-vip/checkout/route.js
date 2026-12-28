import { NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { checkoutVip } from "@/lib/pagos.mjs";

export async function POST(req) {
  const checkout = checkoutVip(await req.json().catch(() => null));
  if (!checkout) {
    return NextResponse.json({ error: "Este enlace de pago no es válido. Pídele a Mariajesus uno nuevo." }, { status: 400 });
  }

  const origin = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ...checkout,
      phone_number_collection: { enabled: true },
      custom_fields: [{ key: "customer_name", label: { type: "custom", custom: "Nombre completo" }, type: "text" }],
      locale: "es",
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/reserva-vip?plan=${checkout.metadata.plan}`,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Error creando checkout VIP:", err.message);
    return NextResponse.json({ error: "No se pudo iniciar el pago. Inténtalo de nuevo en unos minutos." }, { status: 500 });
  }
}
