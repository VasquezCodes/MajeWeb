// Reglas de acceso de la plataforma de alumnas. Funciones puras, sin Firebase.

const DIA_MS = 24 * 60 * 60 * 1000;

export function diasRestantes(expiresAt, ahora) {
  return Math.max(0, Math.ceil((expiresAt - ahora) / DIA_MS));
}

// Si la alumna recompra con el acceso aún vigente, los días se suman al vencimiento actual.
export function nuevoVencimiento(expiresAtActual, ahora, accessDays) {
  const base = expiresAtActual && expiresAtActual > ahora ? expiresAtActual : ahora;
  return new Date(base.getTime() + accessDays * DIA_MS);
}

export function puedeDescargar(matricula, programa, path, ahora) {
  return Boolean(matricula) && matricula.expiresAt > ahora && programa.materials.some((m) => m.path === path);
}
