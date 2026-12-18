// app/reserva-vip/page.jsx
// Página de reserva VIP: no se enlaza desde la web, Maje la manda por WhatsApp.
import Image from "next/image";
import BotonesPago from "./BotonesPago";
import { resolverReserva, conComisionCuotas, formatoUSD, COMISION_CUOTAS_PORCENTAJE } from "@/lib/pagos.mjs";
import { waLink } from "@/lib/whatsapp";

export const metadata = {
  title: "Reserva tu lugar",
  robots: { index: false, follow: false },
};

const texto = (v) => (typeof v === "string" ? v : undefined);

export default async function ReservaVipPage({ searchParams }) {
  const params = await searchParams;
  const enlace = { plan: texto(params.plan), monto: texto(params.monto), f: texto(params.f) };
  const reserva = params.pagado ? null : resolverReserva(enlace, process.env.RESERVA_VIP_SECRET);

  return (
    <main className="min-h-screen bg-spa-taupe-dark text-spa-cream grid lg:grid-cols-2">
      <div className="relative aspect-[4/3] lg:aspect-auto">
        <Image
          src="/sesionFotosMaje/IMG_0220.jpg"
          alt="Mariajesus Matos, fundadora de Majé Nails Academy"
          fill
          priority
          sizes="(max-width:1024px) 100vw, 50vw"
          className="object-cover object-[52%_30%]"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-transparent via-transparent to-spa-taupe-dark" />
      </div>

      <section className="flex items-center px-6 sm:px-10 lg:px-16 py-12 lg:py-20">
        <div className="w-full max-w-md">
          {params.pagado ? (
            <>
              <h1 className="font-serif italic text-5xl sm:text-6xl leading-none">Tu lugar está reservado</h1>
              <p className="mt-6 text-spa-sand/90 leading-relaxed">
                Recibimos tu pago y te llegó la confirmación por correo. Mariajesus te escribe por WhatsApp para darte los siguientes pasos.
              </p>
            </>
          ) : reserva ? (
            <>
              <h1 className="font-serif italic text-5xl sm:text-6xl leading-none">{reserva.titulo}</h1>
              <p className="mt-10 text-spa-sand/80">Reserva tu lugar con</p>
              <p className="font-serif text-[clamp(4.5rem,14vw,7.5rem)] leading-none tracking-tight text-spa-clay">
                {formatoUSD(reserva.centavos)}
              </p>
              <p className="mt-4 text-spa-sand/80 leading-relaxed">
                Es el pago de reserva de tu mentoría. El resto lo acuerdas con Mariajesus.
              </p>
              <BotonesPago
                enlace={enlace}
                contado={formatoUSD(reserva.centavos)}
                cuotas={formatoUSD(conComisionCuotas(reserva.centavos))}
                comision={COMISION_CUOTAS_PORCENTAJE}
              />
            </>
          ) : (
            <>
              <h1 className="font-serif italic text-5xl leading-none">Este enlace no es válido</h1>
              <p className="mt-6 text-spa-sand/90 leading-relaxed">
                Puede que se haya copiado incompleto. Escríbele a Mariajesus y te manda uno nuevo.
              </p>
              <a
                href={waLink("Hola Mariajesus, el enlace de reserva no me abre. ¿Me mandas uno nuevo?")}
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
