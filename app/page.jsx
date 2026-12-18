import LandingClient from "../components/LandingClient";

// Landing de captación a WhatsApp (público: manicuristas que buscan formación).
// Server component: define la metadata y renderiza el cliente con las animaciones.
export const metadata = {
  title: {
    absolute:
      "Formación profesional en uñas para manicuristas | Maje Nails Academy",
  },
  description:
    "Formación de alto nivel para manicuristas que quieren dominar la Manicura Rusa High Level, trabajar con estructura y cobrar lo que valen. Método VIP Presencial en Orlando, Ruta VIP Online y Asesoría Express. Aplica o escríbenos por WhatsApp.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "De manicurista a experta · Maje Nails Academy",
    description:
      "Formación de alto nivel para manicuristas que no se conforman con lo básico. Estructura, criterio y acabados que fidelizan.",
    url: "/",
    siteName: "Maje Nails Academy",
    images: [
      {
        url: "/nuevasImg/nuevoHero.jpg",
        width: 1200,
        height: 800,
        alt: "Mariajesus Matos · Maje Nails Academy",
      },
    ],
    locale: "es_US",
    type: "website",
  },
};

export default function HomePage() {
  return <LandingClient />;
}
