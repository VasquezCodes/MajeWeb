'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, LockKeyhole, MessagesSquare, RefreshCw, UsersRound } from 'lucide-react';
import AdminProtectedRoute from '@/components/AdminProtectedRoute';
import Conversacion from '@/components/aula/Conversacion';
import { useAuth } from '@/contexts/AuthContext';
import { Directorio, Privados } from './Alumnas';
import Materiales from './Materiales';
import s from './Alumnas.module.css';

const secciones = [
  ['alumnas', 'Alumnas', UsersRound],
  ['materiales', 'Materiales', BookOpen],
  ['comunidad', 'Comunidad', MessagesSquare],
  ['privado', 'Privado VIP', LockKeyhole],
];

async function solicitar(user, ruta, opciones = {}) {
  const token = await user.getIdToken().catch(() => null);
  if (!token) throw new Error('No pudimos validar tu sesión. Vuelve a iniciar sesión.');
  const respuesta = await fetch(ruta, {
    ...opciones, cache: 'no-store', headers: { Authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!respuesta) throw new Error('No pudimos conectar con el aula. Revisa tu conexión e inténtalo de nuevo.');
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok || !datos) {
    throw new Error(datos?.error || 'No pudimos completar la operación. Inténtalo de nuevo.');
  }
  return datos;
}

function Aula({ user }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [vista, setVista] = useState({ id: 'alumnas' });
  const [busqueda, setBusqueda] = useState('');
  const contenido = useRef(null);

  const cargar = useCallback(async (signal, cambioGuardado = false) => {
    try {
      const resultado = await solicitar(user, '/api/admin/alumnas', { signal });
      if (signal?.aborted) return;
      setDatos(resultado);
      setError('');
    } catch (err) {
      if (signal?.aborted) return;
      setDatos(null);
      setError((cambioGuardado ? 'El cambio se guardó, pero no pudimos actualizar la lista. ' : '') + err.message);
    } finally {
      if (!signal?.aborted) setCargando(false);
    }
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    cargar(controller.signal);
    return () => controller.abort();
  }, [cargar]);

  async function guardar(ruta, opciones) {
    await solicitar(user, ruta, opciones);
    setCargando(true);
    await cargar(undefined, true);
  }

  function abrirDestino(destino) {
    setVista(destino);
    contenido.current.focus({ preventScroll: true });
    contenido.current.scrollIntoView({ block: 'start' });
  }

  return (
    <main className={s.pagina}>
      <div className={s.contenedor}>
        <div className={s.barra}>
          <Link className={s.enlace} href="/admin/dashboard"><ArrowLeft size={17} aria-hidden /> Volver al panel</Link>
          <button className={s.enlace} type="button" disabled={cargando}
            onClick={() => { setCargando(true); cargar(); }}>
            <RefreshCw size={16} aria-hidden /> {cargando ? 'Actualizando…' : 'Actualizar datos'}
          </button>
        </div>
        <h1>Aula de alumnas</h1>
        <nav className={s.secciones} aria-label="Secciones del aula">
          {secciones.map(([id, nombre, Icono]) => (
            <button type="button" key={id} aria-pressed={vista.id === id}
              onClick={() => { if (vista.id !== id) setVista({ id }); }}>
              <Icono size={18} aria-hidden /> {nombre}
            </button>
          ))}
        </nav>
        <div ref={contenido} tabIndex={-1} className={s.contenido} aria-busy={cargando}>
          {error && <p role="alert" className={s.error}>{error}</p>}
          {!datos && cargando && <p role="status">Cargando el aula…</p>}
          {datos && vista.id === 'alumnas' && (
            <Directorio datos={datos} busqueda={busqueda} buscar={setBusqueda} abrir={abrirDestino} />
          )}
          {datos && vista.id === 'materiales' && (
            <Materiales datos={datos} inicial={vista} guardar={guardar} cargando={cargando} />
          )}
          {datos && vista.id === 'comunidad' && (
            <section className={s.conversaciones}>
              <h2>Comunidad</h2>
              <p className={s.bajada}>Aquí participan las alumnas con acceso vigente a un programa distinto de VIP Online.</p>
              <Conversacion admin espacio="comunidad" />
            </section>
          )}
          {datos && vista.id === 'privado' && (
            <Privados datos={datos} inicial={vista.uid} />
          )}
        </div>
      </div>
    </main>
  );
}

export default function AlumnasPage() {
  const { user } = useAuth();
  return <AdminProtectedRoute>{user && <Aula key={user.uid} user={user} />}</AdminProtectedRoute>;
}
