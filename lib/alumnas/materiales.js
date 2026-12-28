export const MAX_PDF = 4_000_000;
export const TAMANO_PARTE = 750_000;

// Solo se publican enlaces HTTPS de servicios admitidos, sin credenciales ni puertos alternativos.
function validarEnlace(enlace) {
  if (typeof enlace !== 'string' || enlace.length > 1200) return null;
  try {
    const url = new URL(enlace);
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export function enlaceVivo(enlace) {
  const url = validarEnlace(enlace);
  if (!url) return null;
  if (url.hostname === 'meet.google.com' && /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/.test(url.pathname)) return url.href;
  if (/^(?:[\w-]+\.)?zoom\.us$/.test(url.hostname) && /^\/(?:j\/\d{9,12}|my\/[\w.-]+)\/?$/.test(url.pathname)) return url.href;
  return null;
}

export { esFechaValida as fechaValida } from '../presencial.js';

export function reproductor(enlace) {
  const url = validarEnlace(enlace);
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, '');
  const ruta = url.pathname;
  if (host === 'drive.google.com') {
    const id = ruta.match(/^\/file\/d\/([\w-]+)(?:\/|$)/)?.[1] || url.searchParams.get('id');
    return /^[\w-]{10,150}$/.test(id || '') ? `https://drive.google.com/file/d/${id}/preview` : null;
  }
  if (host === 'youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
    const id = host === 'youtu.be' ? ruta.slice(1) :
      url.searchParams.get('v') || ruta.match(/^\/(?:embed|shorts)\/([\w-]+)/)?.[1];
    return /^[\w-]{11}$/.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = ruta.match(/^\/(?:video\/)?(\d{5,15})(?:\/([a-zA-Z0-9]+))?\/?$/);
    if (!match) return null;
    const hash = match[2] || url.searchParams.get('h');
    if (hash && !/^[a-zA-Z0-9]{1,60}$/.test(hash)) return null;
    return `https://player.vimeo.com/video/${match[1]}${hash ? '?h=' + hash : ''}`;
  }
  return null;
}

export function idProgramaValido(id) {
  return typeof id === 'string' && /^[\w-]{1,100}$/.test(id);
}
