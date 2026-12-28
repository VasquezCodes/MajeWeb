import { redirect } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, CalendarDays,
  House, LibraryBig, LockKeyhole, MessagesSquare, UsersRound,
} from 'lucide-react';
import { diasRestantes } from '@/lib/alumnas/acceso';
import { avance } from '@/lib/alumnas/practica';
import { espaciosVigentes } from '@/lib/alumnas/programas';
import { agendaDeAlumna, diaLocal, programasDeAlumna, sesionAlumna } from '@/lib/alumnas/servidor';
import { waLink } from '@/lib/whatsapp';
import Conversacion from '@/components/aula/Conversacion';
import Cuenta from './Cuenta';
import Movimiento from './Movimiento';
import Marca from './Marca';
import Agenda from './Agenda';
import Practica from './Practica';
import Recursos from './Recursos';
import s from './aula.module.css';

const portadas = {
  'builder-gel': '/manicurasjpg/IMG_6487.jpg',
  'dual-system': '/diseniosjpg/IMG_2147.jpg',
  'pedicura-pro': '/pedicurajpg/IMG_1433.jpg',
  'vip-online': '/sesionFotosMaje/IMG_0235.jpg',
  'vip-presencial': '/manicurasjpg/manicuraCaballero.jpg',
};
const fecha = d => d.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/New_York' });
const ayuda = waLink('Hola, tengo una consulta sobre mi acceso al aula.');
const urlPrograma = id => '/alumnas?programa=' + encodeURIComponent(id);

function Cabecera({ seccion, espacios, nombre, email, conProgramas }) {
  const links = [['inicio', 'Inicio', House]];
  if (conProgramas) links.push(['biblioteca', 'Biblioteca', LibraryBig]);
  if (espacios.comunidad) links.push(['comunidad', 'Comunidad', UsersRound]);
  if (espacios.privado) links.push(['privado', 'Espacio privado', LockKeyhole]);
  return (
    <header className={s.cabecera}>
      <a className={s.saltar} href="#contenido">Saltar al contenido</a>
      <div className={s.interior}>
        <Marca href="/" />
        <nav aria-label="Mi aula" className={s.navegacion}>
          {links.map(([key, titulo, Icono]) => (
            <Link key={key} aria-label={titulo} aria-current={key === seccion ? 'page' : undefined}
              href={key === 'inicio' ? '/alumnas' : '/alumnas?vista=' + key} prefetch={false}>
              <Icono aria-hidden="true" size={19} />
              {key === 'privado' ? <span className={s.privado}><span className={s.prefijoPrivado}>Espacio </span>privado</span> : titulo}
            </Link>
          ))}
        </nav>
        <Cuenta key={seccion} nombre={nombre} email={email} ayuda={ayuda} />
      </div>
    </header>
  );
}

function Tarjeta({ programa, ahora }) {
  const { id, title, expiresAt } = programa;
  const dias = diasRestantes(expiresAt, ahora);
  const { pasos, hechos, porcentaje } = avance(programa);
  return (
    <Link data-entrada href={urlPrograma(id)} className={s.tarjeta} prefetch={false}>
      <div className={s.portada}>
        <Image src={portadas[id] || '/manicurasjpg/IMG_5756.jpg'} alt="" sizes="(max-width: 580px) 255px, 400px" fill />
      </div>
      <div className={s.datos}>
        <div className={s.encabezado}>
          <span className={s.etiqueta}>{id === 'vip-online' ? 'Online · Privado' : 'Presencial'}</span>
          <span className={s.flecha}><ArrowUpRight size={18} /></span>
        </div>
        <h3>{title}</h3>
        <p className={s.vigencia}><CalendarDays size={15} /> {dias === 1 ? '1 día restante' : dias + ' días restantes'}</p>
        {pasos.length > 0 && (
          <div className={s.avance}>
            <span>{hechos} de {pasos.length} pasos</span><strong>{porcentaje}%</strong>
            <progress aria-label={'Avance de ' + title} value={hechos} max={pasos.length} />
          </div>
        )}
      </div>
    </Link>
  );
}

function Presentacion({ nombre, actual }) {
  const { pasos, hechos } = avance(actual);
  const siguiente = pasos.find(([id]) => !actual.completados.includes(id));
  return (
    <section className={s.hero} data-retrato>
      <Image src="/sesionFotosMaje/IMG_0288.jpg" alt="" sizes="(max-width: 740px) 86vw, 480px" fill priority />
      <div className={s.saludo}>
        <h1 data-entrada>Hola{nombre && <>, <em>{nombre}
          <svg aria-hidden="true" viewBox="0 0 130 16" preserveAspectRatio="none">
            <path data-trazo d="M2 12Q56 -3 128 6Q73 5 2 14Z" />
            <path data-trazo d="M47 13Q80 6 114 10Q94 10 47 14Z" />
          </svg>
        </em></>}</h1>
        <p data-entrada>{siguiente ? <>Tu próximo paso en <strong>{actual.title}</strong><br />{siguiente[1]}</> : <>Vuelve a tus materiales de <strong>{actual.title}</strong>.</>}</p>
        <Link data-entrada href={urlPrograma(actual.id)} className={s.boton}>
          {siguiente ? (hechos ? 'Continuar práctica' : 'Empezar práctica') : 'Ver programa'} <ArrowRight size={17} />
        </Link>
      </div>
    </section>
  );
}

function Mentora({ privado }) {
  return (
    <aside className={s.mentora}>
      <div>
        <Image src="/sesionFotosMaje/IMG_0268.jpg" width={56} height={56} alt="" />
        <div><small>Tu mentora</small><strong>Mariajesus Matos</strong></div>
      </div>
      <Link className={s.textoBoton} href={'/alumnas?vista=' + (privado ? 'privado' : 'comunidad')}>
        <MessagesSquare size={18} /> {privado ? 'Escribir en privado' : 'Preguntar en Comunidad'} <ArrowRight size={16} />
      </Link>
    </aside>
  );
}

function Programa({ programa }) {
  const { id, title, completados, expiresAt } = programa;
  const { pasos } = avance(programa);
  return (
    <>
      <Link href="/alumnas" className={s.textoBoton}><ArrowLeft size={16} /> Mis programas</Link>
      <h1 data-entrada className={s.titulo}>{title}</h1>
      <p className={s.subtitulo}>Acceso hasta el {fecha(expiresAt)}</p>
      {programa.materials.length > 0 && (
        <section data-entrada className={s.panel}>
          <h2>Material de apoyo</h2>
          <Recursos programa={programa} />
        </section>
      )}
      {pasos.length > 0 && <Practica programa={id} pasos={pasos} inicial={completados} key={id} />}
      {!pasos.length && !programa.materials.length && <p>El material de este programa se publicará aquí.</p>}
    </>
  );
}

export default async function MisProgramasPage({ searchParams }) {
  const sesion = await sesionAlumna();
  if (!sesion) redirect('/alumnas/login');
  const programas = await programasDeAlumna(sesion.uid);
  const ahora = new Date();
  const activos = programas.filter(p => p.expiresAt > ahora);
  const vencidos = programas.filter(p => p.expiresAt <= ahora);
  const espacios = espaciosVigentes(activos, ahora);
  const { vista = 'inicio', programa } = await searchParams;
  const detalle = activos.find(p => p.id === programa);
  const nombre = sesion.name?.trim().split(/\s+/)[0].slice(0, 23) || '';
  const actual = activos.find(p => p.completados.length && avance(p).porcentaje < 100)
    || activos.find(p => avance(p).porcentaje < 100) || activos[0];
  const conversacion = vista === 'comunidad' || vista === 'privado';
  if ((programa && !detalle) || (conversacion && !espacios[vista]) || (vista === 'biblioteca' && !actual)) redirect('/alumnas');
  const fechas = !conversacion && actual ? await agendaDeAlumna(detalle ? [detalle] : activos) : [];
  return (
    <>
      <Cabecera seccion={detalle ? 'inicio' : vista} espacios={espacios} nombre={nombre} email={sesion.email} conProgramas={!!actual} />
      <Movimiento escena={detalle?.id || vista} className={s.contenido} id="contenido">
        <div className={s.principal}>
          {detalle ? <Programa programa={detalle} /> : conversacion ? (
            <>
              <h1 data-entrada className={s.titulo}>{vista === 'privado' ? 'Espacio privado' : 'Comunidad'}</h1>
              <p className={s.subtitulo}>{vista === 'privado' ? 'Consulta con Maje y recibe comentarios sobre tu práctica.' : 'Comparte tus dudas y prácticas con Maje y las demás alumnas de la academia.'}</p>
              <div data-entrada><Conversacion espacio={vista} key={vista} /></div>
            </>
          ) : vista === 'biblioteca' ? (
            <>
              <h1 data-entrada className={s.titulo}>Biblioteca</h1>
              <p className={s.subtitulo}>Tus guías, videos y materiales de apoyo, organizados por programa.</p>
              {activos.map(p => (
                <section data-entrada key={p.id} className={s.panel}>
                  <h2>{p.title}</h2>
                  <Recursos programa={p} incluirGuia />
                </section>
              ))}
            </>
          ) : (
            <>
              {actual ? (
                <>
                  <Presentacion nombre={nombre} actual={actual} />
                  <div data-entrada className={s.seccion}>
                    <h2>Mis programas</h2>
                    <Link className={s.textoBoton} href="/alumnas?vista=biblioteca">Ver biblioteca <ArrowRight size={16} /></Link>
                  </div>
                  <div className={s.programas}>{activos.map(p => <Tarjeta key={p.id} programa={p} ahora={ahora} />)}</div>
                  {activos.filter(p => p.materials.length > 0).map(p => (
                    <section data-entrada key={p.id} className={s.panel}>
                      <h2>{activos.length === 1 ? 'Material de apoyo' : p.title}</h2>
                      <Recursos programa={p} />
                    </section>
                  ))}
                </>
              ) : (
                <section data-entrada className={s.panel}>
                  <BookOpen size={32} />
                  <h1 data-entrada className={s.titulo}>Mis programas</h1>
                  <p className={s.subtitulo}>{vencidos.length ? 'No tienes programas activos.' : 'Cuando se confirme tu inscripción, aquí encontrarás tus programas. Revisa que hayas entrado con el correo de tu compra.'}</p>
                  <a href={ayuda} className={s.boton}>Consultar con Maje <ArrowUpRight size={17} /></a>
                </section>
              )}
              {vencidos.length > 0 && <section data-entrada className={s.panel}>
                <h2>Acceso vencido</h2>
                {vencidos.map(p => (
                  <a key={p.id} className={s.recurso} href={waLink(`Hola, quiero renovar mi acceso a ${p.title}.`)}>
                    <span><strong>{p.title}</strong><small>Finalizó el {fecha(p.expiresAt)}</small></span>
                    <span className={s.textoBoton}>Renovar <ArrowUpRight size={17} /></span>
                  </a>
                ))}
              </section>}
            </>
          )}
        </div>
        {actual && <div data-entrada className={s.lateral}>
          {!conversacion && <Agenda fechas={fechas} hoy={diaLocal(ahora)} />}
          {!conversacion && (espacios.comunidad || espacios.privado) && <Mentora privado={detalle ? detalle.id === 'vip-online' : espacios.privado} />}
          {conversacion && (
            <div className={s.panel}>
              <h2>Antes de publicar</h2>
              <p className={s.suave}>Usa fotos de tu trabajo con buena luz. Evita incluir rostros, nombres y datos de tus clientas.</p>
              <Link href="/alumnas?vista=biblioteca" className={s.textoBoton}><LibraryBig size={17} /> Abrir biblioteca</Link>
            </div>
          )}
        </div>}
      </Movimiento>
    </>
  );
}
