
import { NextResponse } from "next/server";
import stripe from "@/lib/stripe";
import { adminDb } from "@/lib/firebaseAdmin";
import { claseProxima } from "@/lib/presencial";

export async function POST(req) {
    try {
        const { courseId } = await req.json().catch(() => null) ?? {};

        if (typeof courseId !== "string" || !courseId.trim() || courseId.includes("/") || courseId.length > 500) {
            return NextResponse.json({ error: "Curso no especificado" }, { status: 400 });
        }

        if (!adminDb) {
            return NextResponse.json({ error: "Error de configuración de servidor" }, { status: 500 });
        }

        // 1. Verificar disponibilidad en Firestore
        const courseRef = adminDb.collection("presencial_courses").doc(courseId);
        const courseDoc = await courseRef.get();

        if (!courseDoc.exists) {
            return NextResponse.json({ error: "Curso no encontrado" }, { status: 404 });
        }

        const courseData = claseProxima(courseDoc.data());
        if (!courseData) {
            return NextResponse.json({ error: "Esta clase ya no está disponible para inscripción." }, { status: 409 });
        }

        const { title, price, isFull } = courseData;
        if (isFull) {
            return NextResponse.json({ error: "Lo sentimos, el cupo para este curso está lleno." }, { status: 409 });
        }

        const currency = process.env.STRIPE_CURRENCY || "usd";
        const origin = (process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
        const success_url = `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`;
        const cancel_url = `${origin}/presencial`;

        // 2. Crear sesión de Stripe
        const session = await stripe.checkout.sessions.create({
            mode: "payment",
            payment_method_types: [
                "card",
                "cashapp",
                "affirm",
                "afterpay_clearpay",
                "klarna",
            ],
            payment_method_options: {
                afterpay_clearpay: { setup_future_usage: "none" },
                affirm: {},
                cashapp: {},
            },
            line_items: [
                {
                    price_data: {
                        currency,
                        product_data: {
                            name: title,
                            description: `Formación presencial · ${courseData.dates} · Maje Nail Spa`,
                            metadata: {
                                courseId: courseId,
                                type: "presencial_class"
                            }
                        },
                        unit_amount: price,
                    },
                    quantity: 1,
                },
            ],
            success_url,
            cancel_url,
            metadata: {
                type: "presencial_class",
                payment_type: "full",
                full_price: (price / 100).toFixed(2),
                courseId,
                courseTitle: title.slice(0, 500),
                bookingDate: courseData.startDate,
                dateText: courseData.dates
            },
            phone_number_collection: {
                enabled: true,
            },
            custom_fields: [
                {
                    key: 'customer_name',
                    label: {
                        type: 'custom',
                        custom: 'Nombre completo de la participante',
                    },
                    type: 'text',
                },
            ],
        });

        return NextResponse.json({ url: session.url });

    } catch (error) {
        console.error("Error creating presencial checkout session:", error);
        return NextResponse.json({ error: "Error al iniciar el pago" }, { status: 500 });
    }
}
