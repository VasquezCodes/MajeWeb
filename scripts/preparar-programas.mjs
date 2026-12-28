// Uso: node --env-file=.env scripts/preparar-programas.mjs <id-del-proyecto>
// Solo crea programas faltantes. Conserva los archivos y ajustes que ya haya cargado Maje.
import { adminDb } from '../lib/firebaseAdmin.js';
import { PROGRAMAS } from '../lib/alumnas/programas.js';

const proyecto = process.argv[2];
if (!proyecto || proyecto !== process.env.FIREBASE_PROJECT_ID || proyecto !== process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
  throw new Error('Indica el ID del proyecto que corresponde al servidor y a la web.');
}

const refs = Object.keys(PROGRAMAS).map(id => adminDb.collection('programs').doc(id));
const nuevos = await adminDb.runTransaction(async tx => {
  const docs = await tx.getAll(...refs);
  const faltantes = docs.filter(doc => !doc.exists);
  for (const doc of faltantes) tx.create(doc.ref, { ...PROGRAMAS[doc.id], materials: [] });
  return faltantes.length;
});
console.log(proyecto, 'Programas creados:', nuevos);
for (const doc of await adminDb.getAll(...refs)) {
  const { title, accessDays, materials } = doc.data();
  console.log(doc.id, title, accessDays, 'días, recursos:', materials.length);
}
await adminDb.terminate();
