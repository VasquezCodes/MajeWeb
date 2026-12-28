// lib/firebaseAuth.js
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { firebaseApp } from "./firebaseCliente";

const auth = getAuth(firebaseApp);

// Solo en desarrollo local con el emulador de Firebase
if (process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST && firebaseApp.options.projectId?.startsWith('demo-') && !auth.emulatorConfig) {
  connectAuthEmulator(auth, `http://${process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
}

export { auth };
export default auth;
