// Límites compartidos por el editor y el servidor.
export const MAX_TEXTO = 1500;
export const MAX_RESPUESTAS = 40;
export const MAX_FOTO = 3_000_000;
export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];

export function errorFoto(foto) {
  if (!foto?.size || !TIPOS_FOTO.includes(foto.type)) return 'Elige una foto JPEG, PNG o WebP.';
  if (foto.size > MAX_FOTO) return 'La foto supera los 3 MB. Elige una más pequeña.';
  return null;
}

export function errorTexto(texto, espacio) {
  if (typeof texto !== 'string' || !texto.trim()) return 'Escribe un mensaje antes de enviarlo.';
  if (texto.length > MAX_TEXTO) return `Puedes escribir hasta ${MAX_TEXTO} caracteres.`;
  if (espacio === 'comunidad' && /[^\s@]@[^\s@]+\.[^\s@]/u.test(texto)) {
    return 'Por privacidad, quita las direcciones de correo antes de publicar.';
  }
  return null;
}
