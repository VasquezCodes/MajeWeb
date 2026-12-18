// lib/aplicacion.js
// Formulario de aplicación a las mentorías VIP: opciones y validación.
// Lo usan el formulario (cliente) y /api/aplicacion (servidor), así no se desalinean.

export const PROGRAMAS_APLICACION = [
  "Método VIP Presencial · Manicura Rusa",
  "Método VIP Presencial · Sistema Dual Pro",
  "Método VIP Presencial · Pedicura Pro",
  "Ruta VIP Online · Técnica de manicura",
  "Ruta VIP Online · Negocio y marketing",
];

// La primera opción es la de principiantes: no aplica, va a la lista de espera.
export const EXPERIENCIA_PRINCIPIANTE = "Estoy empezando (menos de 1 año)";
export const EXPERIENCIA_OPCIONES = [
  EXPERIENCIA_PRINCIPIANTE,
  "1 a 2 años",
  "3 a 5 años",
  "Más de 5 años",
];

const texto = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Valida lo que llega del formulario.
 * @returns {{ ok: true, data: object } | { ok: false, error: string }}
 */
export function validarAplicacion(raw) {
  const data = {
    nombre: texto(raw?.nombre, 100),
    whatsapp: texto(raw?.whatsapp, 30),
    email: texto(raw?.email, 120),
    programa: texto(raw?.programa, 100),
    experiencia: texto(raw?.experiencia, 60),
  };

  if (data.nombre.length < 2) return { ok: false, error: "Escribe tu nombre." };
  if ((data.whatsapp.match(/\d/g) || []).length < 7)
    return { ok: false, error: "Escribe un número de WhatsApp válido, con código de país." };
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
    return { ok: false, error: "El correo no es válido." };
  if (!PROGRAMAS_APLICACION.includes(data.programa))
    return { ok: false, error: "Elige el programa que te interesa." };
  if (!EXPERIENCIA_OPCIONES.includes(data.experiencia))
    return { ok: false, error: "Indica tus años de experiencia." };
  if (data.experiencia === EXPERIENCIA_PRINCIPIANTE)
    return { ok: false, error: "Las mentorías VIP son para manicuristas con experiencia." };

  return { ok: true, data };
}
