import Link from 'next/link';
import { ArrowUpRight, Download, FileText, NotebookPen, Video } from 'lucide-react';
import { reproductor, enlaceVivo, fechaValida } from '@/lib/alumnas/materiales';
import { PRACTICA } from '@/lib/alumnas/practica';
import VideoClase from './VideoClase';
import s from './aula.module.css';

export default function Recursos({ programa, incluirGuia = false }) {
  const { id, materials } = programa;
  return (
    <div className={s.recursos}>
      {incluirGuia && PRACTICA[id] && (
        <Link className={s.recurso} href={`/alumnas?programa=${id}`}>
          <span className={s.icono}><NotebookPen size={20} /></span>
          <span><strong>Guía de práctica</strong><small>{PRACTICA[id].length} pasos · Interactiva</small></span>
          <ArrowUpRight size={18} />
        </Link>
      )}
      {materials.map(m => {
        if (m.tipo === 'vivo' && enlaceVivo(m.url) && fechaValida(m.dia)) {
          const dia = new Date(m.dia).toLocaleDateString('es', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
          return (
            <a key={m.id} href={m.url} className={s.recurso} target="_blank" rel="noreferrer">
              <span className={s.icono}><Video size={20} /></span>
              <span><strong>{m.title}</strong><small>Clase en vivo · {dia} · Orlando</small></span>
              <ArrowUpRight size={18} />
            </a>
          );
        }
        if (m.tipo === 'video') {
          const url = reproductor(m.url);
          if (!url) return null;
          return <VideoClase key={m.id} titulo={m.title} url={url} />;
        }
        if (!m.path) return null;
        const enlace = '/api/alumnas/material?' + new URLSearchParams({ programa: id, archivo: m.path });
        return (
          <a className={s.recurso} href={enlace} key={m.path}>
            <span className={s.icono}><FileText size={20} /></span>
            <span><strong>{m.title}</strong><small>Descargar {m.tipo === 'pdf' && 'PDF'}</small></span>
            <Download size={18} />
          </a>
        );
      })}
    </div>
  );
}
