// app/reserva-vip/page.jsx
// Maje comparte el enlace de pago por WhatsApp.
import Image from "next/image";
import BotonesPago from "./BotonesPago";
import { resolverReserva, formatoUSD } from "@/lib/pagos.mjs";
import { waLink } from "@/lib/whatsapp";

export const metadata = {
  title: "Inscripción VIP",
  robots: { index: false, follow: false },
};

export default async function ReservaVipPage({ searchParams }) {
  const reserva = resolverReserva(await searchParams);

  return (
    <main className="min-h-screen bg-spa-taupe-dark text-spa-cream grid grid-cols-1 grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      <div className="relative min-w-0 w-full aspect-[4/3] max-h-[36svh] lg:max-h-none lg:aspect-auto">
        <Image
          src="/sesionFotosMaje/IMG_0220.jpg"
          alt="Mariajesus Matos, fundadora de Maje Nails Academy"
          fill
          priority
          sizes="(max-width:1024px) 100vw, 50vw"
          className="object-cover object-[52%_30%]"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-transparent via-transparent to-spa-taupe-dark" />
      </div>

      <section className="flex min-w-0 items-center px-5 sm:px-10 lg:px-16 py-9 lg:py-20">
        <div className="w-full min-w-0 max-w-md mx-auto lg:mx-0">
          {reserva ? (
            <>
              <h1 className="font-serif italic text-[clamp(2.5rem,11vw,3rem)] sm:text-6xl leading-none">{reserva.titulo}</h1>
              <p className="mt-7 text-spa-sand/80">Precio total del programa en USD</p>
              <p className="font-serif text-[clamp(4.5rem,14vw,7.5rem)] leading-none tracking-tight text-spa-clay">
                {formatoUSD(reserva.centavos)}
              </p>
              <p className="mt-4 text-spa-sand/80 leading-relaxed">
                El total es el mismo con tarjeta o en cuotas. Cuando se confirme el pago,
                tendrás 60 días de acceso al aula. Usa el correo con el que quieras entrar.
              </p>
              <BotonesPago enlace={{ plan: reserva.plan }} total={formatoUSD(reserva.centavos)} />
            </>
          ) : (
            <>
              <h1 className="font-serif italic text-[clamp(2.5rem,11vw,3rem)] leading-none">Este enlace no es válido</h1>
              <p className="mt-6 text-spa-sand/90 leading-relaxed">
                Puede que se haya copiado incompleto. Escríbele a Mariajesus y te manda uno nuevo.
              </p>
              <a
                href={waLink("Hola Mariajesus, el enlace de pago no me abre. ¿Me mandas uno nuevo?")}
                className="mt-8 inline-block rounded-full bg-spa-cream text-spa-espresso px-6 py-3 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-spa-clay"
              >
                Pedir enlace por WhatsApp
              </a>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
