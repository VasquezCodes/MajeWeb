// /lib/firebase.js
import { firebaseApp as app, firebaseConfig } from "./firebaseCliente";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const db = getFirestore(app);
if (process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST && firebaseConfig.projectId?.startsWith('demo-')) {
  const [host, port] = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST.split(':');
  connectFirestoreEmulator(db, host, Number(port));
}

export { db, app as firebaseApp };
export default db;
