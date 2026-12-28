// components/landing/data.js
// Contenido de la landing de captación.
// ⚠️ Los textos marcados con [MOCK] son provisionales — reemplazar por datos reales.

export const STATS = [
  { value: 8, prefix: "+", suffix: "", label: "años elevando la industria" }, // [MOCK]
  { value: 500, prefix: "+", suffix: "", label: "manicuristas formadas" }, // [MOCK]
  { value: 100, prefix: "", suffix: "%", label: "técnica con estructura" },
];

// Frase que se repite en el marquee bajo el hero
export const MARQUEE_WORDS = [
  "Manicura Rusa High Level",
  "Sistema Dual",
  "PolyGel",
  "Estructura & Criterio",
  "Acabados que fidelizan",
  "Mentorías VIP",
];

export const PAINS = [
  "Trabajas todo el día, pero no logras cobrar lo que tu tiempo realmente vale.",
  "Improvisas en cada servicio porque nadie te enseñó una estructura de verdad.",
  "Tus clientas no regresan y no terminas de entender por qué.",
  "Ves a otras manicuristas subir de nivel y sientes que te quedaste atrás.",
];

export const OUTCOMES = [
  "Dominas la Manicura Rusa High Level con estructura, criterio y seguridad.",
  "Entregas acabados impecables que fidelizan clientas y se pagan solos.",
  "Subes tus precios sin miedo, porque tu trabajo respalda cada cifra.",
  "Trabajas con un método claro, no con suerte ni improvisación.",
];

// Las mentorías VIP no muestran precio (se aplica por formulario).
// La Asesoría Express es la única oferta con precio visible.
// Sin `href` ni `cta`, el botón de la tarjeta dice "Aplicar" y abre el Google Form de aplicación.
export const PROGRAMS = [
  {
    id: "vip-presencial",
    eyebrow: "Presencial · Orlando, FL",
    title: "Método VIP Presencial",
    subtitle: "60 días · 2 sesiones presenciales",
    description:
      "2 sesiones presenciales con Mariajesus y 3 llamadas de seguimiento de 1 hora a lo largo de 60 días. Incluye almuerzo y práctica con modelo real. Programas: Manicura Rusa, Sistema Dual Pro o Pedicura Pro.",
    image: "/diseniosjpg/IMG_2147.jpg",
    featured: true,
  },
  {
    id: "vip-online",
    eyebrow: "Online · Desde cualquier lugar",
    title: "Ruta VIP Online",
    subtitle: "60 días · 4 llamadas en vivo",
    description:
      "Programa de 60 días con una llamada en vivo de 2 horas y 3 llamadas de seguimiento de 1 hora. Eliges tu ruta: técnica de manicura, o negocio y marketing.",
    image: "/portadaMentoria.jpeg",
    featured: false,
  },
  {
    id: "express",
    eyebrow: "Asesoría · Pago único",
    title: "Asesoría Express",
    // TODO(Maje): falta definir duración, formato y qué incluye; no prometer nada hasta tenerlo.
    subtitle: "97 USD",
    description:
      "La forma más directa de empezar a trabajar con Mariajesus. Cuéntale tu caso, paga en la web y te escribirá por WhatsApp para agendar.",
    image: "/diseniosjpg/IMG_4309.jpg",
    href: "/asesoria-express",
    cta: "Reservar asesoría",
    featured: false,
  },
];

export const PORTFOLIO = [
  "/diseniosjpg/IMG_0981.jpg",
  "/diseniosjpg/IMG_1006.jpg",
  "/diseniosjpg/IMG_1999.jpg",
  "/diseniosjpg/IMG_2147.jpg",
  "/diseniosjpg/IMG_3323.jpg",
  "/diseniosjpg/IMG_4309.jpg",
  "/diseniosjpg/IMG_4324.jpg",
  "/diseniosjpg/IMG_5246.jpg",
  "/diseniosjpg/IMG_5274.jpg",
  "/diseniosjpg/IMG_6536.jpg",
  "/diseniosjpg/IMG_6907.jpg",
  "/diseniosjpg/IMG_6913.jpg",
];

// Testimonios reales de alumnas. La sección solo se renderiza si hay al menos uno,
// así que basta con agregar objetos aquí para que vuelva a aparecer en la landing.
// Formato: { name: "Nombre A.", role: "Manicurista · Ciudad", text: "..." }
export const TESTIMONIALS = [];

export const FAQS = [
  {
    q: "¿Necesito experiencia previa?",
    a: "Sí. El Método VIP Presencial y la Ruta VIP Online son para manicuristas que ya trabajan y quieren subir de nivel. Si estás empezando, escríbenos por WhatsApp y te apuntamos en la lista de espera del futuro programa grabado.",
  },
  {
    q: "¿Qué diferencia hay entre el Método VIP Presencial y la Ruta VIP Online?",
    a: "Las dos duran 60 días. El Método VIP Presencial son 2 sesiones presenciales en Orlando y 3 llamadas de seguimiento de 1 hora, con almuerzo y modelo real, en Manicura Rusa, Sistema Dual Pro o Pedicura Pro. La Ruta VIP Online es una llamada en vivo de 2 horas y 3 llamadas de seguimiento de 1 hora, en técnica de manicura o en negocio y marketing. El marketing solo se trabaja en la ruta online.",
  },
  {
    q: "¿Cuánto cuestan las mentorías?",
    a: "Las mentorías VIP no tienen precio publicado: aplicas con el formulario, Mariajesus revisa tu perfil y te responde con los detalles. La Asesoría Express cuesta 97 USD.",
  },
  {
    q: "¿Entregan certificado?",
    a: "Sí. Al completar tu formación recibes una certificación que respalda tu nivel técnico y profesional.",
  },
  {
    q: "¿Cómo reservo mi cupo?",
    a: "Para el Método VIP Presencial o la Ruta VIP Online, llena el formulario de aplicación y Mariajesus te contacta. La Asesoría Express la pagas en la web y Mariajesus te escribe por WhatsApp para agendar. Los cupos son limitados.",
  },
];
