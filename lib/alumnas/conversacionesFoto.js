import sharp from 'sharp';
import { errorFoto } from './conversaciones.js';

const FORMATO = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' };
// Margen para los campos y la ruta del documento de Firestore.
const MAX_WEBP = 448_000;

function formatoDeImagen(bytes) {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// No se conserva el original. Sharp aplica la orientación y descarta EXIF, GPS y demás metadatos.
export async function comprimirFoto(foto) {
  if (errorFoto(foto)) return null;
  try {
    const bytes = Buffer.from(await foto.arrayBuffer());
    const formato = formatoDeImagen(bytes);
    if (!formato || formato !== FORMATO[foto.type]) return null;
    const imagen = sharp(bytes, { limitInputPixels: 25_000_000, failOn: 'warning' });
    const info = await imagen.metadata();
    if (info.format !== formato || info.pages > 1) return null;
    for (const [lado, quality] of [[1440, 82], [1024, 75], [720, 65], [480, 58]]) {
      const webp = await imagen.clone().rotate()
        .resize(lado, lado, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality, alphaQuality: quality }).toBuffer();
      if (webp.length <= MAX_WEBP) return webp;
    }
  } catch {
    // Imágenes dañadas o fuera del límite de píxeles.
  }
  return null;
}
