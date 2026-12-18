// app/asesoria-express/page.jsx
import FormularioAsesoria from "./FormularioAsesoria";
import { ASESORIA_EXPRESS_CENTAVOS, formatoUSD } from "@/lib/pagos.mjs";

export const metadata = {
  title: "Asesoría Express",
  description: "Una asesoría puntual con Mariajesus para resolver tus dudas de manicura y de tu negocio.",
};

export default async function AsesoriaExpressPage({ searchParams }) {
  const { pagado } = await searchParams;

  return (
    <div className="bg-spa-cream text-spa-espresso">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 py-16 lg:py-24 grid gap-12 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <header>
          <h1 className="font-serif italic text-5xl sm:text-6xl leading-none">Asesoría Express</h1>
          <p className="mt-8 font-serif text-7xl leading-none text-spa-taupe">{formatoUSD(ASESORIA_EXPRESS_CENTAVOS)}</p>
          <p className="mt-8 max-w-sm text-spa-mocha leading-relaxed">
            Una asesoría puntual con Mariajesus para resolver tus dudas. Cuéntale tu caso antes de pagar y llegará a la sesión sabiendo en qué ayudarte.
          </p>
        </header>

        {pagado ? (
          <section className="lg:pt-4">
            <h2 className="font-serif text-3xl">Pago recibido</h2>
            <p className="mt-4 max-w-prose text-spa-mocha leading-relaxed">
              Mariajesus ya tiene tus respuestas. Te escribirá por WhatsApp para acordar el día y la hora de tu asesoría.
            </p>
          </section>
        ) : (
          <FormularioAsesoria precio={formatoUSD(ASESORIA_EXPRESS_CENTAVOS)} />
        )}
      </div>
    </div>
  );
}
