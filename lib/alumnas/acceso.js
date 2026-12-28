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

export function visiblePara(matricula, ahora) {
  return Boolean(matricula && (!matricula.startsAt || matricula.startsAt <= ahora) && matricula.expiresAt > ahora);
}

export function materialAutorizado(matricula, programa, path, ahora) {
  if (!path || !programa || !visiblePara(matricula, ahora)) return null;
  const propio = matricula.materials?.find(m => m.path === path);
  const material = propio || programa.materials?.find(m => m.path === path);
  return material ? { material, individual: Boolean(propio) } : null;
}
