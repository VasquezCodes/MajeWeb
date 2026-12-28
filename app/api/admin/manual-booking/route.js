import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { Resend } from 'resend';
import { adminDb } from '@/lib/firebaseAdmin';
import { requireAdmin } from '@/lib/requireAdmin';
import { concederAcceso } from '@/lib/alumnas/alta';
import { PROGRAMAS } from '@/lib/alumnas/programas';
import { claseProxima, esFechaValida } from '@/lib/presencial';

const EMAIL_FROM = process.env.EMAIL_FROM || 'Maje Nail Spa <onboarding@resend.dev>';
const OWNER_EMAIL = process.env.OWNER_EMAIL;
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const texto = value => typeof value === 'string' ? value.trim() : '';
const escapar = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const error = (message, status = 400) => NextResponse.json({ error: message }, { status });

async function enviarCorreo(to, subject, html, clave) {
    if (!resend) return 'unavailable';
    try {
        const respuesta = await resend.emails.send({ from: EMAIL_FROM, to, subject, html }, { idempotencyKey: clave });
        if (respuesta.data?.id && !respuesta.error) return 'sent';
    } catch {
        // Puede fallar la conexión o Resend puede devolver un error sin lanzar una excepción.
    }
    console.error('No se pudo confirmar el envío del correo', clave);
    return 'review';
}

async function matricular({ programId, clientEmail, clientName }, orderId) {
    if (!programId) return 'not_applicable';
    try {
        const alta = await concederAcceso({ email: clientEmail, nombre: clientName, programId, orderId });
        if (alta) return alta.correoEnviado ? 'complete' : 'email_pending';
    } catch {
        // El alta puede haber alcanzado a crear la matrícula antes de fallar el correo.
    }
    console.error('Revisar matrícula', orderId, programId);
    return 'review';
}

export async function POST(req) {
    const denied = await requireAdmin(req);
    if (denied) return denied;
    if (!adminDb) return error('No se pudo conectar con la base de datos.', 500);

    const body = await req.json().catch(() => null);
    if (!body || typeof body.requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(body.requestId)) {
        return error('Falta el identificador de la operación. Actualiza el panel.');
    }
    const { amountPaid, totalPrice, paymentType, paymentMethod, paymentVerified, programId = null, courseId = null } = body;
    const clientName = texto(body.clientName);
    const clientEmail = texto(body.clientEmail).toLowerCase();
    const clientPhone = texto(body.clientPhone);
    const notes = texto(body.notes);
    const bookingDate = body.bookingDate || null;
    if (!clientName || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(clientEmail)) {
        return error('Ingresa el nombre y un correo válido.');
    }
    if (bookingDate && !esFechaValida(bookingDate)) return error('La fecha no es válida.');
    if (paymentType !== 'full' || !Number.isSafeInteger(amountPaid) || amountPaid <= 0 ||
        amountPaid !== totalPrice || (body.currency ?? 'usd') !== 'usd') {
        return error('Solo se admiten pagos completos en USD.');
    }
    if (paymentVerified !== true || !['zelle', 'cash'].includes(paymentMethod)) {
        return error('Confirma que verificaste la recepción del pago total.');
    }
    if (programId !== null && (typeof programId !== 'string' || !Object.hasOwn(PROGRAMAS, programId))) {
        return error('Selecciona un programa válido.');
    }
    if (programId && paymentMethod !== 'zelle') return error('Para matricular, verifica el pago total por Zelle.');
    if (courseId !== null && (programId || typeof courseId !== 'string' || !courseId.trim() || courseId.includes('/'))) {
        return error('Selecciona una clase presencial válida.');
    }

    const serviceId = programId || courseId || 'manual_service';
    const serviceName = programId ? PROGRAMAS[programId].title : texto(body.serviceName);
    if (!serviceName) return error('Ingresa el nombre del servicio.');

    const orderId = `manual_${body.requestId}`;
    const orderRef = adminDb.collection('orders').doc(orderId);
    const bookingRef = adminDb.collection('bookings').doc(orderId);
    const estadoInicial = programId ? 'pending' : 'not_applicable';
    const pago = {
        clientName, clientEmail, clientPhone, programId, serviceId, serviceName, bookingDate,
        paymentMethod, paymentType, pricePaid: amountPaid, notes,
    };

    let resultado;
    try {
        // Solo quien crea la orden ejecuta los efectos externos. Firestore puede repetir la transacción.
        resultado = await adminDb.runTransaction(async tx => {
            const anterior = await tx.get(orderRef);
            if (anterior.exists) {
                const reserva = (await tx.get(bookingRef)).data();
                if (!reserva || Object.keys(pago).some(key => reserva[key] !== pago[key])) {
                    return { error: 'La operación ya se registró con otros datos. Revisa la agenda antes de continuar.' };
                }
                return { repetida: true, estado: reserva.processing };
            }

            let grupo = '';
            if (courseId) {
                const courseRef = adminDb.collection('presencial_courses').doc(courseId);
                const curso = claseProxima((await tx.get(courseRef)).data());
                if (!curso || curso.isFull || curso.startDate !== bookingDate ||
                    curso.price !== amountPaid || curso.title !== serviceName) {
                    return { error: 'La clase no está disponible o sus datos cambiaron. Revisa la fecha, el precio y el cupo.' };
                }
                grupo = texto(curso.whatsappGroupUrl);
                tx.update(courseRef, { enrolled: FieldValue.increment(1) });
            } else if (bookingDate) {
                const dia = adminDb.collection('publicBookedDays').doc(bookingDate);
                if ((await tx.get(dia)).exists) return { error: 'La fecha ya está ocupada o bloqueada.' };
                tx.set(dia, { bookedAt: FieldValue.serverTimestamp(), manuallyBlocked: true });
            }

            const comunes = {
                programId, currency: 'usd', status: 'paid', notes, source: 'manual-admin',
                paymentMethod, paymentVerified, createdAt: FieldValue.serverTimestamp(),
            };
            tx.set(orderRef, {
                ...comunes, stripe_id: 'manual', type: 'manual_entry', amount_total: amountPaid,
                buyer: { name: clientName, email: clientEmail, phone: clientPhone },
                items: [{ name: serviceName, quantity: 1, amount_total: amountPaid, currency: 'usd' }],
                cart_summary: [{ id: serviceId, title: serviceName, price: totalPrice / 100, bookingDate, dateText: bookingDate }],
                booking_dates: bookingDate ? { [serviceId]: bookingDate } : {},
                payment_type: paymentType,
                program_ids: programId ? [programId] : [],
                enrollment_status: estadoInicial,
            });
            tx.set(bookingRef, {
                ...comunes, ...pago, orderId, userId: clientEmail, amount: totalPrice, price: totalPrice,
                processing: { access: estadoInicial, email: 'pending' },
            });
            return { grupo };
        });
    } catch {
        console.error('No se pudo confirmar la operación manual', orderId);
        return error('No se pudo confirmar la reserva. Vuelve a intentarlo desde este mismo formulario.', 500);
    }

    if (resultado.error) return error(resultado.error, 409);
    if (resultado.repetida) {
        return NextResponse.json({ success: true, orderId, repeated: true, processing: resultado.estado });
    }

    // El pago ya está registrado. Un fallo de alta o envío nunca debe provocar un segundo cobro o alta.
    const importe = `$${(amountPaid / 100).toFixed(2)} USD`;
    const servicio = escapar(serviceName);
    const fecha = bookingDate ? new Date(bookingDate).toLocaleDateString('es-US', { dateStyle: 'long', timeZone: 'UTC' }) : '';
    const grupo = /^https:\/\/(chat\.)?whatsapp\.com\//i.test(resultado.grupo)
        ? `<p><a href="${escapar(resultado.grupo)}">Únete al grupo de WhatsApp de tu clase</a></p>` : '';
    const [access, email, ownerEmail] = await Promise.all([
        matricular(pago, orderId),
        enviarCorreo(clientEmail, 'Confirmación de pago · Maje Nail Spa',
            `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
              <h2>¡Gracias, ${escapar(clientName)}!</h2>
              <p>Verificamos tu pago completo de <strong>${importe}</strong> por ${servicio}.</p>
              ${fecha ? `<p>Tu reserva es para el ${fecha}.</p>` : ''}${grupo}
              <p>Si tienes alguna pregunta, escríbenos al +1 (321) 314-5268.</p>
            </div>`, `${orderId}-confirmacion`),
        OWNER_EMAIL ? enviarCorreo(OWNER_EMAIL, 'Pago manual registrado · Maje Nail Spa',
            `<p>${escapar(clientName)} · ${servicio} · ${importe}</p><p>${escapar(notes)}</p>`, `${orderId}-admin`) : 'not_applicable',
    ]);
    const processing = { access, email, ownerEmail };
    try {
        const batch = adminDb.batch();
        batch.update(bookingRef, { processing });
        batch.update(orderRef, { enrollment_status: access });
        await batch.commit();
    } catch {
        console.error('No se pudo guardar el resultado de matrícula y correos', orderId);
        processing.saveFailed = true;
    }
    return NextResponse.json({ success: true, orderId, processing });
}
