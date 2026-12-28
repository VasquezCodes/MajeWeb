import { useState } from 'react';
import { BookOpen, LockKeyhole, Search, UsersRound } from 'lucide-react';
import Conversacion from '@/components/aula/Conversacion';
import s from './Alumnas.module.css';

const fecha = new Intl.DateTimeFormat('es', {
  timeZone: 'America/New_York', day: 'numeric', month: 'short', year: 'numeric',
});

const normalizar = (cadena) => cadena.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const contacto = (a) => a.email || `Sin correo · Cuenta …${a.uid.slice(-6)}`;

export function acceso(programa, ahora) {
  if (programa.fin <= ahora) return `Venció el ${fecha.format(programa.fin)}`;
  if (programa.inicio > ahora) return `Comienza el ${fecha.format(programa.inicio)}`;
  return `Vigente hasta el ${fecha.format(programa.fin)}`;
}

export function ElegirAlumna({ alumnas, uid, elegir }) {
  return (
    <label className={s.campo}>
      Alumna
      <select value={uid} onChange={(e) => elegir(e.target.value)}>
        <option value="">Selecciona una alumna</option>
        {alumnas.map((a) => (
          <option key={a.uid} value={a.uid}>{a.nombre || 'Alumna'} · {contacto(a)}</option>
        ))}
      </select>
    </label>
  );
}

export function Directorio({ datos, busqueda, buscar, abrir }) {
  const { alumnas, ahora } = datos;
  const termino = normalizar(busqueda.trim());
  const visibles = alumnas.filter((a) =>
    normalizar([a.nombre, a.email, ...a.programas.map((p) => p.title)].join(' ')).includes(termino)
  );

  return (
    <section className={s.superficie} aria-label="Directorio de alumnas">
      <div className={s.herramientas}>
        <div>
          <h2>Alumnas</h2>
          <p className={s.secundario} role="status">
            {termino ? `${visibles.length} de ${alumnas.length}` : alumnas.length} {alumnas.length === 1 ? 'alumna' : 'alumnas'}
          </p>
        </div>
        <label className={s.buscador}>
          <Search size={19} aria-hidden />
          <input type="search" aria-label="Buscar por nombre, correo o programa" placeholder="Nombre, correo o programa"
            value={busqueda} onChange={(e) => buscar(e.target.value)} />
        </label>
      </div>
      {visibles.length ? (
        <ul className={s.directorio}>
          {visibles.map((a) => (
            <li key={a.uid} className={s.fila}>
              <div className={s.perfil}>
                <span aria-hidden>{(a.nombre || 'A')[0].toUpperCase()}</span>
                <div>
                  <h3>{a.nombre || 'Alumna'}</h3>
                  <p className={s.secundario}>{contacto(a)}</p>
                </div>
              </div>
              <ul className={s.matriculas}>
                {a.programas.map((p) => (
                  <li key={p.id}>
                    <div>
                      <strong>{p.title}</strong>
                      <p className={s.estado} data-vigente={p.inicio <= ahora && p.fin > ahora}>{acceso(p, ahora)}</p>
                    </div>
                    <div className={s.acciones}>
                      {p.id === 'vip-online' && (
                        <button type="button" className={s.enlace}
                          aria-label={`Privado VIP con ${a.nombre || 'alumna'} · ${contacto(a)}`}
                          onClick={() => abrir({ id: 'privado', uid: a.uid })}>
                          <LockKeyhole size={16} aria-hidden /> Privado VIP
                        </button>
                      )}
                      <button type="button" className={s.secundarioBtn}
                        aria-label={`Material individual de ${a.nombre || 'alumna'} en ${p.title} · ${contacto(a)}`}
                        onClick={() => abrir({ id: 'materiales', uid: a.uid, programa: p.id })}>
                        <BookOpen size={16} aria-hidden /> Material individual
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : (
        <div className={s.vacio}>
          <UsersRound size={30} aria-hidden />
          <p>{termino ? 'No hay coincidencias. Prueba con otro nombre, correo o programa.' : 'Las alumnas aparecerán aquí cuando tengan una matrícula.'}</p>
          {termino && <button type="button" className={s.enlace} onClick={() => buscar('')}>Limpiar búsqueda</button>}
        </div>
      )}
    </section>
  );
}

export function Privados({ datos, inicial }) {
  const [uid, setUid] = useState(inicial || '');
  const vip = datos.alumnas.filter((a) => a.programas.some((p) => p.id === 'vip-online'));
  const alumna = vip.find((a) => a.uid === uid);
  const matricula = alumna?.programas.find((p) => p.id === 'vip-online');
  return (
    <section className={s.conversaciones}>
      <h2>Privado VIP</h2>
      <p className={s.bajada}>Cada alumna de Ruta VIP Online tiene una conversación privada contigo.</p>
      {!vip.length ? <p className={s.vacio}>Todavía no hay alumnas de Ruta VIP Online.</p> : (
        <div className={s.seleccion}>
          <ElegirAlumna alumnas={vip} uid={alumna?.uid || ''} elegir={setUid} />
          {alumna && (
            <div className={s.identidad}>
              <strong>{alumna.nombre || 'Alumna'}</strong>
              <p>{contacto(alumna)}</p>
              <p className={s.secundario}>{acceso(matricula, datos.ahora)}</p>
            </div>
          )}
        </div>
      )}
      {alumna && <Conversacion key={alumna.uid} admin espacio="privado" alumnaId={alumna.uid} />}
    </section>
  );
}
