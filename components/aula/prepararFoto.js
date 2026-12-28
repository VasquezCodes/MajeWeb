import { errorFoto, TIPOS_FOTO } from '@/lib/alumnas/conversaciones';

// La cámara de un teléfono puede producir 48 MP. Enviar solo una copia acotada para la pantalla.
export async function prepararFoto(file) {
  if (!TIPOS_FOTO.includes(file.type) || !file.size) throw new Error('Elige una foto JPEG, PNG o WebP.');
  if (file.size > 15_000_000) throw new Error('Elige una foto de hasta 15 MB.');
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('No se pudo leer esta foto. Prueba con otra.'));
    });
    const { naturalWidth: w, naturalHeight: h } = img;
    if (w * h > 65_000_000) throw new Error('La resolución es demasiado alta. Elige una imagen más pequeña.');
    const escala = 1600 / Math.max(w, h);
    if (escala >= 1 && !errorFoto(file)) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * Math.min(1, escala)));
    canvas.height = Math.max(1, Math.round(h * Math.min(1, escala)));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const copia = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .87));
    canvas.width = canvas.height = 0;
    if (errorFoto(copia)) throw new Error('No se pudo reducir esta foto. Prueba con otra más pequeña.');
    return copia;
  } finally {
    URL.revokeObjectURL(img.src);
  }
}
