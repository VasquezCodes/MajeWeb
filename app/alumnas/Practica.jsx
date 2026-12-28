'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Printer } from 'lucide-react';
import { Celebracion, Progreso } from './Movimiento';
import s from './aula.module.css';

export default function Practica({ programa, pasos, inicial }) {
  const [hechos, setHechos] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [ultimo, setUltimo] = useState(null);
  const router = useRouter();

  async function marcar(paso) {
    const hecho = !hechos.includes(paso);
    setGuardando(true);
    setError('');
    setUltimo(hecho ? paso : null);
    setHechos(hecho ? [...hechos, paso] : hechos.filter(id => id !== paso));
    try {
      const respuesta = await fetch('/api/alumnas/practica', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ programa, paso, hecho }),
      });
      if (!respuesta.ok) throw new Error((await respuesta.json()).error);
      router.refresh();
    } catch (e) {
      setUltimo(null);
      setHechos(hechos);
      setError(e instanceof TypeError ? 'No se guardó el cambio. Revisa tu conexión.' : e.message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <section data-entrada className={s.panel}>
      <div className={s.encabezado}>
        <h2>Guía de práctica</h2>
        <button className={s.textoBoton} onClick={() => window.print()}><Printer size={17} /> Imprimir</button>
      </div>
      <p className={s.suave} aria-live="polite">{hechos.length === pasos.length
        ? 'Completaste la guía. Puedes volver a repasar cada paso mientras tengas acceso.'
        : `${hechos.length} de ${pasos.length} pasos. Marca cada uno cuando lo completes.`}</p>
      {error && <p role="alert" className={s.error}>{error}</p>}
      <div aria-hidden="true" className={s.progreso}>
        <Progreso fraccion={hechos.length / pasos.length} />
      </div>
      <ol className={s.pasos} aria-busy={guardando}>
        {pasos.map(([id, titulo, detalle]) => (
          <li key={id}>
            <label>
              <input className="sr-only" type="checkbox" disabled={guardando} checked={hechos.includes(id)} onChange={() => marcar(id)} />
              <span aria-hidden="true" className={s.casilla}>{hechos.includes(id) && <Check size={16} />}{ultimo === id && <Celebracion terminado={hechos.length === pasos.length} />}</span>
              <span><strong>{titulo}</strong><span className={s.suave}>{detalle}</span></span>
            </label>
          </li>
        ))}
      </ol>
    </section>
  );
}
