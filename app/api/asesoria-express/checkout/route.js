// app/api/asesoria-express/checkout/route.js
// Cobra la Asesoría Express y guarda el formulario en la sesión de Stripe;
// el webhook lo envía por correo a Maje cuando el pago se confirma.
import { NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { ASESORIA_EXPRESS_CENTAVOS } from "@/lib/pagos.mjs";

// Campos del formulario y su largo máximo (metadata de Stripe admite hasta 500 caracteres por valor).
const CAMPOS = { nombre: 100, email: 200, whatsapp: 40, pais: 60, experiencia: 100, dudas: 500 };

export async function POST(req) {
  const datos = await req.json().catch(() => ({}));
  const form = {};
  for (const [campo, max] of Object.entries(CAMPOS)) {
    const valor = typeof datos[campo] === "string" ? datos[campo].trim() : "";
    if (!valor || valor.length > max) {
      return NextResponse.json({ error: `Revisa el campo "${campo}": es obligatorio y admite hasta ${max} caracteres.` }, { status: 400 });
    }
    form[campo] = valor;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    return NextResponse.json({ error: "Escribe un correo válido." }, { status: 400 });
  }

  const origin = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: form.email,
      line_items: [{
        quantity: 1,
        price_data: { currency: "usd", unit_amount: ASESORIA_EXPRESS_CENTAVOS, product_data: { name: "Asesoría Express con Mariajesus" } },
      }],
      metadata: { type: "asesoria_express", ...form },
      locale: "es",
      success_url: `${origin}/asesoria-express?pagado=1`,
      cancel_url: `${origin}/asesoria-express`,
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("Error creando checkout de Asesoría Express:", err);
    return NextResponse.json({ error: "No se pudo iniciar el pago. Inténtalo de nuevo en unos minutos." }, { status: 500 });
  }
}
