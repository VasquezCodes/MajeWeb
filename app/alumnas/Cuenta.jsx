'use client';

import { useEffect, useRef } from 'react';
import { ChevronDown, CircleHelp, LogOut } from 'lucide-react';
import { cerrarSesion } from './acciones';
import s from './aula.module.css';

export default function Cuenta({ nombre, email, ayuda }) {
  const perfil = useRef(null);
  useEffect(() => {
    const menu = perfil.current;
    function cerrar(e) {
      if (!menu.contains(e.target)) menu.open = false;
    }
    function tecla(e) {
      if (e.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    }
    document.addEventListener('pointerdown', cerrar);
    document.addEventListener('focusin', cerrar);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', cerrar);
      document.removeEventListener('focusin', cerrar);
      document.removeEventListener('keydown', tecla);
    };
  }, []);

  return (
    <details ref={perfil} className={s.perfil}>
      <summary aria-label="Mi cuenta">
        <span className={s.inicial}>{nombre.charAt(0) || 'A'}</span>
        <span className={s.nombre}>{nombre || 'Mi cuenta'}</span><ChevronDown size={15} />
      </summary>
      <div className={s.menu}>
        <strong>{nombre || 'Mi cuenta'}</strong><small>{email}</small>
        <a href={ayuda}><CircleHelp size={17} /> Pedir ayuda</a>
        <form action={cerrarSesion}><button><LogOut size={17} /> Cerrar sesión</button></form>
      </div>
    </details>
  );
}
