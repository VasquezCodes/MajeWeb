import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2, CirclePlay, ExternalLink, FileText, LockKeyhole, Trash2, UserRound, UsersRound, Video,
} from 'lucide-react';
import { MAX_PDF, enlaceVivo, fechaValida, reproductor } from '@/lib/alumnas/materiales';
import { acceso, contacto, ElegirAlumna } from './Alumnas';
import s from './Alumnas.module.css';

const tipos = {
  video: ['Video', CirclePlay],
  pdf: ['PDF', FileText],
  vivo: ['En vivo', Video],
};
const diaClase = new Intl.DateTimeFormat('es', {
  timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
});
const conHora = (hora) => ` · ${hora} (hora de Orlando)`;

function Editor({ revisar }) {
  const [tipo, setTipo] = useState('video');
  const [error, setError] = useState('');
  const [titulo, setTitulo] = useState('');
  const enlace = useRef(null);
  const vivo = tipo === 'vivo';
  const maximo = vivo ? 100 - conHora('00:00').length : 100;

  function preparar(e) {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    const nombre = titulo.trim();
    if (!nombre || nombre.length > maximo) return setError(`Escribe un título de hasta ${maximo} caracteres.`);
    const archivo = body.get('archivo');
    const url = body.get('enlace')?.trim();
    const dia = body.get('fecha');
    if (tipo === 'pdf' && (!archivo?.size || archivo.size > MAX_PDF || archivo.type !== 'application/pdf')) {
      return setError('Elige un PDF de hasta 4 MB.');
    }
    if (tipo === 'video' && !reproductor(url)) return setError('Usa un enlace de video de Google Drive, Vimeo o YouTube.');
    if (vivo && !enlaceVivo(url)) return setError('Usa un enlace de reunión de Google Meet o Zoom.');
    if (vivo && (!fechaValida(dia) || !body.get('hora'))) return setError('Revisa la fecha y la hora de Orlando.');
    const title = vivo ? nombre + conHora(body.get('hora')) : nombre;
    body.delete('hora');
    body.set('titulo', title);
    body.set('tipo', tipo);
    if (url) body.set('enlace', url);
    setError('');
    revisar({ title, dia, tipo, body, detalle: archivo?.name || url });
  }

  return (
    <form className={s.editor} onSubmit={preparar}>
      <h3>Publicar material</h3>
      <div className={s.opciones} role="group" aria-label="Tipo de material">
        {Object.entries(tipos).map(([id, [nombre, Icono]]) => (
          <button key={id} type="button" aria-pressed={id === tipo} onClick={() => { setTipo(id); setError(''); }}>
            <Icono size={18} aria-hidden /> {nombre}
          </button>
        ))}
      </div>
      <label className={s.campo}>Título
        <input name="titulo" required maxLength={maximo} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </label>
      {tipo === 'video' && !titulo && (
        <button type="button" className={s.atajo} onClick={() => { setTitulo('Bioseguridad'); enlace.current.focus(); }}>
          Usar el título «Bioseguridad»
        </button>
      )}
      {vivo && (
        <div>
          <div className={s.fechas}>
            <label className={s.campo}>Fecha en Orlando<input name="fecha" type="date" required /></label>
            <label className={s.campo}>Hora de Orlando<input name="hora" type="time" required /></label>
          </div>
          <p className={s.ayuda}>La fecha se guarda como AAAA-MM-DD y la hora de Orlando se añade al título.</p>
        </div>
      )}
      {tipo === 'pdf' ? (
        <label className={s.campo}>Archivo PDF de hasta 4 MB
          <input type="file" required name="archivo" accept="application/pdf,.pdf" />
        </label>
      ) : (
        <div>
          <label className={s.campo}>{vivo ? 'Enlace de Google Meet o Zoom' : 'Enlace de Google Drive, Vimeo o YouTube'}
            <input key={tipo} ref={enlace} name="enlace" type="url" placeholder="https://" required autoComplete="off" />
          </label>
          <p className={s.privacidad}>
            <LockKeyhole size={16} aria-hidden />
            Los enlaces externos solo son privados si restringes los permisos en la plataforma de origen.
          </p>
        </div>
      )}
      {error && <p role="alert" className={s.error}>{error}</p>}
      <button type="submit" className={s.principal}>Revisar publicación</button>
    </form>
  );
}

function Publicados({ materiales, quitar }) {
  return (
    <div className={s.publicados}>
      <h3>Materiales publicados</h3>
      {!materiales.length && <p className={s.secundario}>Aún no hay materiales en este destino.</p>}
      <ul>
        {materiales.map((m) => {
          const [tipo, Icono] = tipos[m.tipo] || ['Archivo', FileText];
          const url = m.tipo === 'vivo' ? enlaceVivo(m.url) : m.tipo === 'video' ? reproductor(m.url) : null;
          return (
            <li key={m.id || m.path}>
              <Icono size={20} aria-hidden />
              <div>
                <strong>{m.title}</strong>
                <p className={s.secundario}>
                  {tipo}{fechaValida(m.dia) && <time dateTime={m.dia}> · {diaClase.format(new Date(m.dia))}</time>}
                </p>
                {url && <a className={s.enlace} href={url} target="_blank" rel="noreferrer">
                  Abrir enlace <ExternalLink size={14} aria-hidden />
                </a>}
              </div>
              {/^[a-zA-Z0-9]{20}$/.test(m.id) ? (
                <button type="button" className={s.quitar} aria-label={`Quitar ${m.title}`} onClick={() => quitar(m)}>
                  <Trash2 size={16} aria-hidden /> Quitar
                </button>
              ) : <span className={s.secundario}>Sin opción de quitar</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Confirmacion({ cambio, destino, cancelar, confirmar }) {
  const modal = useRef(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const quitar = !!cambio.id;

  useEffect(() => {
    const dialogo = modal.current;
    dialogo.showModal();
    return () => dialogo.close();
  }, []);

  async function aceptar() {
    if (ocupado) return;
    setOcupado(true);
    setError('');
    try {
      await confirmar();
    } catch (err) {
      setError(err.message);
      setOcupado(false);
    }
  }

  return (
    <dialog className={s.dialogo} ref={modal} aria-labelledby="confirmar-material" aria-describedby="destino-material"
      onCancel={(e) => { e.preventDefault(); if (!ocupado) cancelar(); }}>
      <h2 id="confirmar-material">{quitar ? '¿Quitar este material?' : '¿Publicar este material?'}</h2>
      <p className={s.detalle}>{tipos[cambio.tipo]?.[0] || 'Archivo'} · {cambio.title}</p>
      {fechaValida(cambio.dia) && <p>{diaClase.format(new Date(cambio.dia))}</p>}
      {cambio.detalle && <p className={s.secundario}>{cambio.detalle}</p>}
      <div id="destino-material" className={s.destino}>{destino}</div>
      {quitar && <p>Se eliminará de este destino. Esta acción no se puede deshacer.</p>}
      {error && <p role="alert" className={s.error}>{error}</p>}
      <div className={s.acciones}>
        <button type="button" className={s.secundarioBtn} disabled={ocupado} onClick={cancelar}>Cancelar</button>
        <button type="button" className={s.principal} disabled={ocupado} onClick={aceptar}>
          {ocupado ? 'Guardando…' : quitar ? 'Sí, quitar' : 'Sí, publicar'}
        </button>
      </div>
    </dialog>
  );
}

function Recursos({ programa, alumna, ahora, guardar }) {
  const [cambio, setCambio] = useState(null);
  const [aviso, setAviso] = useState('');
  const [version, setVersion] = useState(0);
  const destino = alumna ? (
    <>
      <strong>Solo para {alumna.nombre || 'esta alumna'}</strong>
      <p>{contacto(alumna)}</p>
      <p>{programa.title} · {acceso(programa, ahora)}</p>
    </>
  ) : (
    <>
      <strong>Para todo el programa · {programa.title}</strong>
      <p>Este destino incluye a todas las alumnas con acceso vigente al programa.</p>
    </>
  );

  async function confirmar() {
    const params = new URLSearchParams({ programa: programa.id });
    if (alumna) params.set('alumna', alumna.uid);
    if (cambio.id) {
      params.set('id', cambio.id);
      await guardar(`/api/admin/materiales?${params}`, { method: 'DELETE' });
    } else {
      params.forEach((valor, campo) => cambio.body.set(campo, valor));
      await guardar('/api/admin/materiales', { method: 'POST', body: cambio.body });
      setVersion((v) => v + 1);
    }
    setCambio(null);
    setAviso(`Se ${cambio.id ? 'quitó' : 'publicó'} «${cambio.title}».`);
  }

  return (
    <>
      <div className={s.destino}>{destino}</div>
      <p role="status" className={s.exito}>{aviso && <><CheckCircle2 size={18} aria-hidden /> {aviso}</>}</p>
      <div className={s.recursos}>
        {alumna && programa.fin <= ahora ? (
          <p className={s.secundario}>El acceso de esta alumna venció. Puedes quitar materiales de su matrícula.</p>
        ) : programa.materials.length >= 100 ? (
          <p>Este destino llegó al límite de 100 materiales. Quita uno antes de publicar otro.</p>
        ) : <Editor key={version} revisar={setCambio} />}
        <Publicados materiales={programa.materials} quitar={setCambio} />
      </div>
      {cambio && <Confirmacion cambio={cambio} destino={destino} cancelar={() => setCambio(null)} confirmar={confirmar} />}
    </>
  );
}

export default function Materiales({ datos, inicial, guardar, cargando }) {
  const [individual, setIndividual] = useState(!!inicial.uid);
  const [uid, setUid] = useState(inicial.uid || '');
  const [id, setId] = useState(inicial.programa || '');
  const alumna = individual ? datos.alumnas.find((a) => a.uid === uid) : null;
  const programas = individual ? alumna?.programas ?? [] : datos.programas;
  const programa = programas.find((p) => p.id === id);

  function cambiarModo(modo) {
    if (modo === individual) return;
    setIndividual(modo);
    setUid('');
    setId('');
  }

  return (
    <section className={s.gestion}>
      <h2>Materiales</h2>
      <div className={s.opciones} role="group" aria-label="Destino del material">
        <button type="button" aria-pressed={!individual} onClick={() => cambiarModo(false)}>
          <UsersRound size={18} aria-hidden /> Para un programa
        </button>
        <button type="button" aria-pressed={individual} onClick={() => cambiarModo(true)}>
          <UserRound size={18} aria-hidden /> Para una alumna
        </button>
      </div>
      <div className={s.selectores}>
        {individual && <ElegirAlumna alumnas={datos.alumnas} uid={alumna?.uid || ''}
          elegir={(valor) => { setUid(valor); setId(''); }} />}
        <label className={s.campo}>
          {individual ? 'Matrícula' : 'Programa'}
          <select value={programa?.id || ''} disabled={!programas.length} onChange={(e) => setId(e.target.value)}>
            <option value="">{individual ? 'Selecciona una matrícula' : 'Selecciona un programa'}</option>
            {programas.map((p) => <option key={p.id} value={p.id}>{p.title}{individual && ` · ${acceso(p, datos.ahora)}`}</option>)}
          </select>
        </label>
      </div>
      {individual && !datos.alumnas.length && <p>Todavía no hay alumnas con matrícula.</p>}
      {!individual && !programas.length && <p>Todavía no hay programas disponibles.</p>}
      {programa && (
        <fieldset disabled={cargando} className={s.zona} aria-label="Gestión del destino seleccionado">
          <Recursos key={`${alumna?.uid || ''}:${programa.id}`} programa={programa} alumna={alumna}
            ahora={datos.ahora} guardar={guardar} />
        </fieldset>
      )}
    </section>
  );
}
