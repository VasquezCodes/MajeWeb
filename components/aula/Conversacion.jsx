'use client';

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { gsap } from 'gsap';
import {
  BadgeCheck, ImagePlus, LockKeyhole, Maximize2, MessageCircle, MessagesSquare,
  RefreshCw, Reply, Send, Trash2, UsersRound, X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { MAX_RESPUESTAS, MAX_TEXTO, TIPOS_FOTO, errorTexto } from '@/lib/alumnas/conversaciones';
import { prepararFoto } from './prepararFoto';
import s from './Conversacion.module.css';

const Sala = createContext(null);
const fecha = new Intl.DateTimeFormat('es', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const falloRed = 'No pudimos conectar con el aula. Revisa tu conexión e inténtalo de nuevo.';

function crearApi(espacio, alumnaId, usuario, accesoPerdido) {
  const ruta = usuario ? '/api/admin/conversaciones' : '/api/alumnas/conversaciones';
  return async (params = {}, opciones = {}) => {
    const query = new URLSearchParams({ espacio, ...params });
    if (usuario && espacio === 'privado') query.set('alumnaId', alumnaId);
    const headers = {};
    if (usuario) {
      const token = await usuario.getIdToken().catch(() => null);
      if (!token) {
        accesoPerdido('Vuelve a iniciar sesión para continuar.');
        throw new Error('Sesión vencida.');
      }
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`${ruta}?${query}`, { ...opciones, headers, cache: 'no-store' })
      .catch(() => { throw new Error(falloRed); });
    if (!res.ok) {
      const mensaje = (await res.json().catch(() => null))?.error || 'No pudimos completar la operación.';
      if (res.status === 401 || (res.status === 403 && (!usuario || opciones.method !== 'POST'))) {
        accesoPerdido(mensaje);
      }
      throw new Error(mensaje);
    }
    if (params.fotoId) return res.blob();
    return res.json();
  };
}

function Foto({ hiloId, mensaje }) {
  const { api } = useContext(Sala);
  const marco = useRef(null);
  const visor = useRef(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let recurso;
    async function cargar() {
      try {
        const foto = await api({ hiloId, fotoId: mensaje.id }, { signal });
        if (signal.aborted) return;
        recurso = URL.createObjectURL(foto);
        setUrl(recurso);
      } catch (err) {
        if (!signal.aborted) setError(err.message);
      }
    }
    const observer = new IntersectionObserver(([entrada]) => {
      if (!entrada.isIntersecting) return;
      observer.disconnect();
      cargar();
    }, { rootMargin: '180px' });
    observer.observe(marco.current);
    return () => {
      observer.disconnect();
      controller.abort();
      if (recurso) URL.revokeObjectURL(recurso);
    };
  }, [api, hiloId, mensaje.id, intento]);

  // La foto parte de su miniatura. Solo se miden los dos rectángulos al abrir el visor.
  const apertura = useRef(null);
  useEffect(() => () => { apertura.current?.kill(); }, []);
  function abrir(e) {
    const dialogo = visor.current;
    const inicio = e.currentTarget.getBoundingClientRect();
    dialogo.showModal();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    apertura.current?.kill();
    dialogo.style.removeProperty('transform');
    const fin = dialogo.getBoundingClientRect();
    apertura.current = gsap.fromTo(dialogo, {
      x: inicio.left + inicio.width / 2 - fin.left - fin.width / 2,
      y: inicio.top + inicio.height / 2 - fin.top - fin.height / 2,
      scale: Math.min(1, inicio.width / fin.width, inicio.height / fin.height),
      opacity: .65,
    }, { x: 0, y: 0, opacity: 1, scale: 1, duration: .38, ease: 'power3.out', clearProps: 'transform,opacity' });
  }

  const alt = `Foto adjunta de ${mensaje.nombre}`;
  return (
    <div className={s.foto} ref={marco}>
      {url ? (
        <>
          <button type="button" className={s.miniatura} aria-label={`Ampliar foto de ${mensaje.nombre}`}
            onClick={abrir}>
            <Image unoptimized alt={alt} src={url} width={360} height={270} />
            <Maximize2 size={30} aria-hidden />
          </button>
          <dialog ref={visor} className={s.visor} aria-label={alt}
            onClick={(e) => { if (e.target === visor.current) visor.current.close(); }}>
            <button type="button" aria-label="Cerrar foto" onClick={() => visor.current.close()}><X aria-hidden /></button>
            <Image unoptimized loading="eager" alt={alt} src={url} width={1440} height={1440} />
          </dialog>
        </>
      ) : error ? (
        <>
          <p role="alert" className={s.error}>{error}</p>
          <button className={s.enlace} type="button" onClick={() => { setError(''); setIntento(intento + 1); }}>
            <RefreshCw size={16} aria-hidden /> Volver a cargar la foto
          </button>
        </>
      ) : <span className={s.nota}>Cargando foto…</span>}
    </div>
  );
}

function Editor({ hiloId, cerrar }) {
  const { espacio, admin, ocupado, guardar } = useContext(Sala);
  const privado = espacio === 'privado';
  const id = useId();
  const campo = useRef(null);
  const archivo = useRef(null);
  const [texto, setTexto] = useState('');
  const [foto, setFoto] = useState(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (hiloId) campo.current.focus();
  }, [hiloId]);
  useEffect(() => () => {
    if (foto) URL.revokeObjectURL(foto.url);
  }, [foto]);

  const [preparando, setPreparando] = useState(false);

  async function elegirFoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    setPreparando(true);
    setError('');
    setFoto(null);
    try {
      const copia = await prepararFoto(file);
      if (archivo.current) setFoto({ file: copia, url: URL.createObjectURL(copia) });
    } catch (err) {
      setError(err.message);
    } finally {
      setPreparando(false);
    }
  }

  async function enviar(e) {
    e.preventDefault();
    if (ocupado || preparando) return;
    const problema = errorTexto(texto, espacio);
    if (problema) {
      setError(problema);
      campo.current.focus();
      return;
    }
    const body = new FormData();
    body.set('texto', texto);
    if (hiloId) body.set('hiloId', hiloId);
    if (foto) body.set('foto', foto.file, 'foto');
    setError('');
    setEnviando(true);
    try {
      await guardar({}, { method: 'POST', body });
      setFoto(null);
      setTexto('');
      cerrar?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const titulo = admin ? 'Escribe un mensaje' : privado ? 'Escríbele a Maje' : 'Haz una pregunta';
  const audiencia = privado
    ? `Solo tú y ${admin ? 'esta alumna' : 'Maje'} pueden ver los mensajes y las fotos.`
    : 'La comunidad verá tu mensaje y tu foto. Evita compartir datos personales.';
  const accion = hiloId || privado ? 'Enviar' : 'Publicar';
  return (
    <form className={hiloId ? s.editorRespuesta : s.editor} onSubmit={enviar}>
      {!hiloId && (
        <>
          <h3 className={s.titulo}><label htmlFor={id}>{titulo}</label></h3>
          <p className={s.audiencia} id={id + '-audiencia'}>
            {privado ? <LockKeyhole size={15} aria-hidden /> : <UsersRound size={16} aria-hidden />}
            {audiencia}
          </p>
        </>
      )}
      <div className={s.campo}>
        <textarea ref={campo} id={id} rows={hiloId ? 2 : 3} maxLength={MAX_TEXTO}
          aria-label={hiloId ? 'Tu respuesta' : undefined}
          aria-describedby={hiloId ? undefined : id + '-audiencia'}
          disabled={enviando} value={texto} onChange={(e) => { setTexto(e.target.value); setError(''); }}
          placeholder={hiloId ? 'Escribe tu respuesta…' : admin ? 'Comparte tu mensaje…' : '¿Qué estás practicando y en qué paso necesitas ayuda?'} />
        {texto.length > 0 && <span className={s.contador}>{texto.length} / {MAX_TEXTO}</span>}
        {foto && (
          <div className={s.adjunta}>
            <Image unoptimized src={foto.url} width={68} height={68} alt="Vista previa de tu foto" />
            <button type="button" disabled={enviando} onClick={() => setFoto(null)} className={s.enlace}>
              <X size={16} aria-hidden /> Quitar foto
            </button>
          </div>
        )}
        <div className={s.acciones}>
          <input hidden ref={archivo} type="file" accept={TIPOS_FOTO.join(',')} onChange={elegirFoto} />
          <button type="button" onClick={() => archivo.current.click()} className={s.enlace}
            disabled={enviando || preparando} aria-describedby={id + '-formato'}>
            <ImagePlus size={19} aria-hidden /> {preparando ? 'Preparando…' : foto ? 'Cambiar foto' : 'Añadir foto'}
          </button>
          <button className={s.enviar} disabled={ocupado || preparando || !texto.trim()} type="submit">
            {enviando ? 'Enviando…' : accion} <Send size={16} aria-hidden />
          </button>
        </div>
      </div>
      <div className={s.pieEditor}>
        <span className={s.nota} id={id + '-formato'}>JPEG, PNG o WebP · hasta 15 MB</span>
        {hiloId && <button type="button" className={s.enlace} onClick={cerrar} disabled={enviando}>Cancelar</button>}
      </div>
      {error && <p role="alert" className={s.error}>{error}</p>}
    </form>
  );
}

function Mensaje({ hiloId, mensaje }) {
  const { guardar, ocupado } = useContext(Sala);
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState('');
  const deMaje = mensaje.rol === 'maje';
  const pregunta = mensaje.id === hiloId;
  if (mensaje.borrado) return <p className={s.nota}>Se eliminó la pregunta original.</p>;

  async function eliminar() {
    try {
      await guardar({ hiloId, mensajeId: mensaje.id }, { method: 'DELETE' });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className={s.mensaje}>
      <div className={s.firma}>
        <span aria-hidden className={deMaje ? s.sello : s.inicial}>{mensaje.nombre[0].toUpperCase()}</span>
        <div>
          <span className={s.nombre}>
            {mensaje.propio && !deMaje ? 'Tú' : mensaje.nombre}
            {deMaje && <BadgeCheck size={16} aria-label="Instructora" />}
          </span>
          <time dateTime={mensaje.creadoEn}>{fecha.format(new Date(mensaje.creadoEn))}</time>
        </div>
        {mensaje.puedeBorrar && !confirmar && (
          <button type="button" className={s.borrar} onClick={() => setConfirmar(true)}
            aria-label={`Borrar ${pregunta ? 'pregunta' : 'respuesta'} de ${mensaje.nombre}`} disabled={ocupado}>
            <Trash2 size={17} aria-hidden />
          </button>
        )}
      </div>
      <p className={s.texto}>{mensaje.texto}</p>
      {mensaje.foto && <Foto hiloId={hiloId} mensaje={mensaje} />}
      {confirmar && (
        <div role="group" aria-label="Confirmar borrado" className={s.confirmacion}>
          <p>¿Borrar este mensaje{mensaje.foto ? ' y su foto' : ''}? {pregunta && 'Se conservarán las respuestas.'}</p>
          <button className={s.enlace} type="button" onClick={() => { setConfirmar(false); setError(''); }} disabled={ocupado}>Cancelar</button>
          <button className={s.peligro} type="button" onClick={eliminar} disabled={ocupado}>Sí, borrar</button>
          {error && <p role="alert" className={s.error}>{error}</p>}
        </div>
      )}
    </div>
  );
}

function Hilo({ hilo, puedePublicar }) {
  const [responder, setResponder] = useState(false);
  const [todas, setTodas] = useState(false);
  const n = hilo.respuestas.length;
  const lleno = n >= MAX_RESPUESTAS;
  return (
    <article className={s.hilo}>
      <Mensaje hiloId={hilo.id} mensaje={hilo} />
      {n > 0 && (
        <div className={s.respuestas}>
          {n > 3 && !todas && (
            <button type="button" className={s.enlace} onClick={() => setTodas(true)}>
              Ver las {n - 2} respuestas anteriores
            </button>
          )}
          {(todas || n <= 3 ? hilo.respuestas : hilo.respuestas.slice(-2)).map((m) => (
            <Mensaje key={m.id} hiloId={hilo.id} mensaje={m} />
          ))}
        </div>
      )}
      {!hilo.borrado && puedePublicar && (
        lleno ? <p className={s.nota}>Este hilo está lleno. Puedes iniciar otra conversación.</p> :
          responder ? <Editor hiloId={hilo.id} cerrar={() => setResponder(false)} /> :
            <div className={s.pieHilo}>
              <span className={s.nota}><MessageCircle size={15} aria-hidden />
                {n ? `${n} ${n === 1 ? 'respuesta' : 'respuestas'}` : 'Sin respuestas'}
              </span>
              <button type="button" className={s.enlace} onClick={() => setResponder(true)}>
                <Reply size={18} aria-hidden /> Responder
              </button>
            </div>
      )}
    </article>
  );
}

function Panel({ espacio, alumnaId, usuario }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [denegado, setDenegado] = useState('');
  const [ocupado, setOcupado] = useState(true);
  const [aviso, setAviso] = useState('Cargando conversaciones…');
  const api = useMemo(() => crearApi(espacio, alumnaId, usuario, setDenegado), [espacio, alumnaId, usuario]);
  const privado = espacio === 'privado';
  const puedePublicar = datos?.puedePublicar !== false;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api({}, { signal }).then((resultado) => {
      if (!signal.aborted) setDatos(resultado);
    }).catch((err) => {
      if (!signal.aborted) setError(err.message);
    }).finally(() => {
      if (signal.aborted) return;
      setOcupado(false);
      setAviso('');
    });
    return () => controller.abort();
  }, [api]);

  async function cargar(cursor) {
    setOcupado(true);
    setError('');
    setAviso('Actualizando…');
    try {
      const pagina = await api(cursor ? { cursor } : {});
      if (cursor) pagina.hilos = [...datos.hilos, ...pagina.hilos];
      setDatos(pagina);
      setAviso('Conversaciones actualizadas.');
    } catch (err) {
      setError(err.message);
      setAviso('');
    } finally {
      setOcupado(false);
    }
  }

  async function guardar(params, opciones) {
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      const { hilo } = await api(params, opciones);
      setDatos((actual) => {
        let hilos = actual.hilos;
        if (!hilo) hilos = hilos.filter((h) => h.id !== params.hiloId);
        else if (hilos.some((h) => h.id === hilo.id)) hilos = hilos.map((h) => h.id === hilo.id ? hilo : h);
        else hilos = [hilo, ...hilos];
        return { ...actual, hilos };
      });
      setAviso(hilo && opciones.method === 'POST' ? 'Mensaje enviado.' : 'Mensaje eliminado.');
    } finally {
      setOcupado(false);
    }
  }

  if (denegado) return <p role="alert" className={s.error}>{denegado}</p>;
  return (
    <Sala.Provider value={{ espacio, admin: !!usuario, api, guardar, ocupado }}>
      <section className={s.panel} aria-label={privado ? 'Mensajes privados' : 'Preguntas de la comunidad'}>
        {datos && (puedePublicar ? <Editor /> :
          <p className={s.nota}>Esta alumna no tiene acceso VIP Online vigente. Puedes consultar y moderar el historial.</p>)}
        <div className={s.barra}>
          <h3 className={s.titulo}>{privado ? 'Mensajes' : 'Preguntas'}</h3>
          <button type="button" onClick={() => cargar()} className={s.enlace} disabled={ocupado}>
            <RefreshCw size={16} aria-hidden /> Actualizar
          </button>
        </div>
        <p className={datos ? s.oculto : s.nota} role="status">{aviso}</p>
        {error && <p role="alert" className={s.error}>{error}</p>}
        {datos && !datos.hilos.length && (
          <div className={s.vacio}>
            <MessagesSquare size={32} strokeWidth={1.4} aria-hidden />
            <h4>Aún no hay {privado ? 'mensajes' : 'preguntas'}</h4>
            {puedePublicar && <p>{usuario ? 'Puedes iniciar la conversación con un mensaje.' :
              privado ? 'Escríbele a Maje para recibir orientación sobre tu práctica. Sus respuestas aparecerán aquí.' :
                'Comparte una duda sobre tu técnica. Si quieres, añade una foto del resultado.'}</p>}
          </div>
        )}
        {datos?.hilos.map((hilo) => <Hilo key={hilo.id} hilo={hilo} puedePublicar={puedePublicar} />)}
        {datos?.siguiente && (
          <button className={s.mas} disabled={ocupado} type="button" onClick={() => cargar(datos.siguiente)}>
            Ver conversaciones anteriores
          </button>
        )}
      </section>
    </Sala.Provider>
  );
}

function PanelAdmin({ espacio, alumnaId }) {
  const { user, loading } = useAuth();
  if (loading) return <p role="status">Cargando conversaciones…</p>;
  if (!user) return <p role="alert">Inicia sesión para administrar las conversaciones.</p>;
  if (espacio === 'privado' && !alumnaId) return <p>Selecciona una alumna para ver sus mensajes.</p>;
  return <Panel key={`${user.uid}:${espacio}:${alumnaId}`} espacio={espacio} alumnaId={alumnaId} usuario={user} />;
}

export default function Conversacion({ espacio, alumnaId, admin = false }) {
  if (admin) return <PanelAdmin espacio={espacio} alumnaId={alumnaId} />;
  return <Panel key={espacio} espacio={espacio} />;
}
