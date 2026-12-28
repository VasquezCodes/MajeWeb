'use client';

import { useRef, useState } from 'react';
import { useCambioDeMes } from './Movimiento';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import s from './aula.module.css';

const textoMes = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const mesCorto = new Intl.DateTimeFormat('es', { month: 'short', timeZone: 'UTC' });

export default function Agenda({ hoy, fechas }) {
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const calendario = useRef(null);
  useCambioDeMes(calendario, mes);
  const [anio, numero] = mes.split('-').map(Number);
  const inicio = new Date(Date.UTC(anio, numero - 1, 1));
  const huecos = (inicio.getUTCDay() + 6) % 7;
  const dias = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
  const mover = delta => setMes(new Date(Date.UTC(anio, numero - 1 + delta, 1)).toISOString().slice(0, 7));
  const fechasMes = fechas.filter(f => f.dia.startsWith(mes));
  const siguientes = fechasMes.length ? fechasMes : fechas.filter(f => f.dia >= hoy).slice(0, 2);

  return (
    <section className={s.agenda} aria-label="Mi calendario">
      <div className={s.encabezado}>
        <h2 className={s.mes} aria-live="polite">{textoMes.format(inicio)}</h2>
        <div className={s.flechas}>
          {mes !== hoy.slice(0, 7) && <button className={s.hoy} onClick={() => setMes(hoy.slice(0, 7))}>Hoy</button>}
          <button onClick={() => mover(-1)} aria-label="Mes anterior"><ChevronLeft size={17} /></button>
          <button onClick={() => mover(1)} aria-label="Mes siguiente"><ChevronRight size={17} /></button>
        </div>
      </div>
      <div ref={calendario} className={s.calendario} aria-hidden="true">
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(dia => <small key={dia}>{dia}</small>)}
        {Array.from({ length: huecos }, (_, i) => <span key={'h' + i} />)}
        {Array.from({ length: dias }, (_, i) => {
          const fecha = mes + '-' + String(i + 1).padStart(2, '0');
          return <span key={fecha} data-hoy={fecha === hoy} data-evento={fechasMes.some(f => f.dia === fecha)}>{i + 1}</span>;
        })}
      </div>
      {siguientes.length > 0 && (
        <div className={s.fechas}>
          <h3 className={s.etiqueta}>{fechasMes.length ? 'Este mes' : 'Próximas fechas'}</h3>
          {siguientes.map(({ dia, titulo, tipo }, i) => (
            <button key={dia + titulo + tipo + i} className={s.fecha} onClick={() => setMes(dia.slice(0, 7))}>
              <time dateTime={dia}>{dia.slice(-2)} <small>{mesCorto.format(new Date(dia)).replace('.', '')}</small></time>
              <span><strong>{titulo}</strong><small>{tipo}</small></span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
