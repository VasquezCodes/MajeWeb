// Alta manual de una alumna en un programa de la plataforma.
// Uso: node --env-file=.env scripts/alta-alumna.mjs <email> <programId> ["Nombre"]
// Es la misma función que usa el webhook de Stripe; también sirve para repetir un alta que falló.
import { concederAcceso } from '../lib/alumnas/alta.js';

const [email, programId, nombre = ''] = process.argv.slice(2);
if (!email || !programId) {
  console.error('Uso: node --env-file=.env scripts/alta-alumna.mjs <email> <programId> ["Nombre"]');
  process.exit(1);
}

const resultado = await concederAcceso({ email, nombre, programId, orderId: `manual-${new Date().toISOString()}` });
if (!resultado) {
  console.error(`No existe el programa "${programId}" en la colección programs de Firestore.`);
  process.exit(1);
}
console.log(`Acceso concedido a ${email} en "${programId}".`);
if (resultado.enlace) {
  console.log(
    process.env.RESEND_API_KEY
      ? 'Alumna nueva: se le ha enviado el correo para elegir contraseña.'
      : `Alumna nueva sin Resend configurado. Envíale este enlace para elegir contraseña:\n${resultado.enlace}`
  );
}
