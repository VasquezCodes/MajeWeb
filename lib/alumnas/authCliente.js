import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, initializeAuth, inMemoryPersistence } from 'firebase/auth';
import { firebaseConfig } from '../firebaseCliente';

// El aula usa una cookie httpOnly. El login no persiste tokens ni cambia la cuenta del panel de Maje.
const app = initializeApp(firebaseConfig, 'alumnas');
export const authAlumnas = initializeAuth(app, { persistence: inMemoryPersistence });
if (process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST && firebaseConfig.projectId?.startsWith('demo-') && !authAlumnas.emulatorConfig) {
  connectAuthEmulator(authAlumnas, `http://${process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
}
