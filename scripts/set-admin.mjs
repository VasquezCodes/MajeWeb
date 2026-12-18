// scripts/set-admin.mjs
// Marca una cuenta de Firebase Auth como administradora (custom claim `admin: true`).
// Uso: node scripts/set-admin.mjs correo@ejemplo.com
// Lee las credenciales de Firebase Admin de .env.local o .env (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY).
// La cuenta tiene que cerrar sesión y volver a entrar para que el permiso se aplique.
import dotenv from 'dotenv';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

dotenv.config({ path: ['.env.local', '.env'], quiet: true });

const email = process.argv[2];
if (!email) {
  console.error('Uso: node scripts/set-admin.mjs correo@ejemplo.com');
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  }),
});

const auth = getAuth();
const user = await auth.getUserByEmail(email);
await auth.setCustomUserClaims(user.uid, { ...user.customClaims, admin: true });
console.log(`Listo: ${email} ya es administradora. Tiene que cerrar sesión y volver a entrar.`);
