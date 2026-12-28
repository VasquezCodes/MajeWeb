'use client';

import { useState } from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import s from './aula.module.css';

// El reproductor externo solo se conecta al abrir el video y se detiene al cerrarlo.
export default function VideoClase({ titulo, url }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <details className={s.video} onToggle={e => setAbierto(e.currentTarget.open)}>
      <summary className={s.recurso}>
        <span className={s.icono}><Play size={19} /></span>
        <span><strong>{titulo}</strong><small>Video</small></span>
        <span className={s.verVideo}>{abierto ? 'Ocultar' : 'Ver'}</span>
      </summary>
      {abierto && <iframe title={titulo} src={url} allow="fullscreen; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
      <a href={url} target="_blank" rel="noreferrer" className={s.textoBoton}>Abrir en otra pestaña <ArrowUpRight size={16} /></a>
    </details>
  );
}
