import { visiblePara } from './acceso.js';

// Estos identificadores coinciden con el carrito y los enlaces VIP.
export const PROGRAMAS = {
  'builder-gel': { title: 'Manicura Rusa', accessDays: 60 },
  'dual-system': { title: 'Sistema Dual Pro', accessDays: 60 },
  'pedicura-pro': { title: 'Pedicura Pro', accessDays: 60 },
  'vip-presencial': { title: 'Método VIP Presencial', accessDays: 60 },
  'vip-online': { title: 'Ruta VIP Online', accessDays: 60 },
};

export function espaciosVigentes(programas, ahora) {
  const activos = programas.filter(p => visiblePara(p, ahora));
  return {
    comunidad: activos.some(p => Object.hasOwn(PROGRAMAS, p.id) && p.id !== 'vip-online'),
    privado: activos.some(p => p.id === 'vip-online'),
  };
}
