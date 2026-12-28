'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircleIcon, ClockIcon } from '@heroicons/react/24/solid';
import { waLink } from '@/lib/whatsapp';

const boton = 'inline-block rounded-xl bg-brand-black text-white px-6 py-3 font-bold';

function EstadoPago({ id }) {
  const [sesion, setSesion] = useState(undefined);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/checkout?session_id=${encodeURIComponent(id)}`, { signal: controller.signal, cache: 'no-store' })
      .then(res => res.ok ? res.json() : null)
      .then(datos => { if (!controller.signal.aborted) setSesion(datos); })
      .catch(() => { if (!controller.signal.aborted) setSesion(null); });
    return () => controller.abort();
  }, [id]);

  if (sesion === undefined) return <p role="status">Verificando tu pago…</p>;
  if (!sesion?.paid) {
    const pendiente = sesion?.status === 'complete' && sesion?.payment_status === 'unpaid';
    return (
      <>
        <ClockIcon className="mx-auto size-14 text-spa-taupe-dark" />
        <h1 className="text-3xl font-bold">{pendiente ? 'Tu pago está en proceso' : 'No pudimos confirmar el pago'}</h1>
        <p>{pendiente
          ? 'Cuando se confirme, recibirás un correo con los siguientes pasos. No necesitas pagar otra vez.'
          : 'Si ya pagaste, revisa tu correo o escríbenos antes de volver a intentarlo.'}</p>
        <button className={boton} onClick={() => window.location.reload()}>Volver a verificar</button>
      </>
    );
  }

  const acceso = sesion.cart_summary?.length > 0;
  const presencial = sesion.type === 'presencial_class';
  const importe = new Intl.NumberFormat('es-US', { style: 'currency', currency: sesion.currency }).format(sesion.amount_total / 100);
  return (
    <>
      <CheckCircleIcon className="mx-auto size-14 text-emerald-600" />
      <h1 className="text-3xl font-bold">¡Pago confirmado!</h1>
      <p className="text-2xl font-bold">{importe} {sesion.currency.toUpperCase()}</p>
      {acceso ? (
        <>
          <ul className="space-y-1 font-medium">
            {sesion.cart_summary.map(({ id, title }) => <li key={id}>{title}</li>)}
          </ul>
          <p>Tu inscripción incluye 60 días de acceso al aula. Cuando esté lista, te enviaremos las instrucciones al correo que usaste para pagar.</p>
          <p>Si es tu primera vez, elige tu contraseña desde ese correo. Si ya tienes una cuenta, entra con tu contraseña habitual.</p>
          <p>Si el enlace venció o no encuentras el correo, usa «Olvidé mi contraseña» en la pantalla de ingreso.</p>
          <Link href="/alumnas/login" className={boton}>Entrar al aula</Link>
        </>
      ) : (
        <>
          {presencial && <p>{sesion.course_title} · {sesion.date_text}</p>}
          <p>Revisa tu correo para conocer los detalles de tu pago.</p>
          <Link href={presencial ? '/presencial' : '/'} className={boton}>Volver</Link>
        </>
      )}
    </>
  );
}

function Retorno() {
  const id = useSearchParams().get('session_id');
  if (!id) return <h1 className="text-2xl font-bold">Falta el enlace de confirmación de tu pago.</h1>;
  return <EstadoPago key={id} id={id} />;
}

export default function SuccessPage() {
  return (
    <main className="min-h-screen grid place-items-center px-6 py-20 font-sans bg-gradient-to-br from-green-50 via-white to-brand-pink-light/20">
      <div className="max-w-lg w-full rounded-3xl shadow-xl bg-white p-6 sm:p-10 text-brand-text text-center space-y-6">
        <Suspense fallback={<p role="status">Verificando tu pago…</p>}>
          <Retorno />
        </Suspense>
        <p><a className="underline underline-offset-4" href={waLink('Hola Mariajesus, tengo una duda sobre mi pago.')}>Consultar por WhatsApp</a></p>
      </div>
    </main>
  );
}
