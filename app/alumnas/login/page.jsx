'use client';

import Image from 'next/image';
import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { authAlumnas as auth } from '@/lib/alumnas/authCliente';
import { waLink } from '@/lib/whatsapp';
import Movimiento from '../Movimiento';
import Marca from '../Marca';
import aula from '../aula.module.css';
import s from './page.module.css';

const sinCambios = () => () => {};

export default function LoginAlumnasPage() {
  const disponible = useSyncExternalStore(sinCambios, () => true, () => false);
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [visible, setVisible] = useState(false);
  const [recuperar, setRecuperar] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    const password = e.currentTarget.elements.namedItem('password')?.value;
    setError('');
    setAviso('');
    setEnviando(true);
    try {
      if (recuperar) {
        auth.languageCode = 'es';
        await sendPasswordResetEmail(auth, email, { url: `${window.location.origin}/alumnas/login` })
          .catch(err => { if (err.code !== 'auth/user-not-found') throw err; });
        setAviso('Si tienes una cuenta, recibirás un enlace por correo para elegir tu contraseña. Revisa también la carpeta de spam.');
        setEnviando(false);
        return;
      }
      const { user } = await signInWithEmailAndPassword(auth, email, password);
      try {
        const res = await fetch('/api/alumnas/sesion', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: await user.getIdToken() }),
        });
        if (!res.ok) throw new Error('sesion');
      } finally {
        await signOut(auth);
      }
      router.replace('/alumnas');
    } catch (err) {
      if (err.code === 'auth/too-many-requests') setError('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.');
      else if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'].includes(err.code)) {
        setError('Revisa tu correo y contraseña e inténtalo de nuevo.');
      } else {
        setError(recuperar ? 'No pudimos enviar el enlace. Vuelve a intentarlo o escríbenos.' : 'No pudimos abrir tu sesión. Inténtalo de nuevo.');
      }
      setEnviando(false);
    }
  }

  return (
    <Movimiento escena="login" className={s.login}>
      <figure className={s.foto} data-retrato>
        <Image src="/sesionFotosMaje/IMG_0284.jpg" priority fill sizes="(max-width: 800px) 100vw, 54vw" alt="Mariajesus Matos" />
        <span aria-hidden="true" data-reflejo className={s.reflejo} />
        <figcaption data-entrada><div><div className={s.firma}>Mariajesus Matos</div><small>Fundadora de Maje Nails Academy</small></div></figcaption>
      </figure>
      <div className={s.contenido}>
        <Marca href="/" />
        <section className={s.panel}>
          <h1 data-entrada>{recuperar ? 'Recupera tu acceso' : 'Bienvenida a tu aula'}</h1>
          <p data-entrada>{recuperar ? 'Te enviaremos un enlace al correo de tu compra para que elijas una nueva contraseña.' : 'Entra con el correo que usaste al comprar tu programa.'}</p>
          <form data-entrada method="post" onSubmit={enviar}>
            <label className={s.campo}>Correo electrónico
              <span className={s.entrada}>
                <Mail size={18} aria-hidden="true" />
                <input required type="email" autoComplete="email" placeholder="tu@correo.com" value={email} onChange={e => setEmail(e.target.value.trim())} />
              </span>
            </label>
            {!recuperar && (
              <div className={s.campo}>
                <label htmlFor="password">Contraseña</label>
                <div className={s.entrada}>
                  <LockKeyhole size={18} aria-hidden="true" />
                  <input required id="password" autoComplete="current-password" type={visible ? 'text' : 'password'} placeholder="Tu contraseña" />
                  <button type="button" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setVisible(!visible)}>
                    {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>
            )}
            <button type="button" className={s.recuperar} disabled={enviando} onClick={() => {
              setRecuperar(!recuperar);
              setError('');
              setAviso('');
              setVisible(false);
            }}>{recuperar ? 'Volver al inicio de sesión' : 'Olvidé mi contraseña'}</button>
            {error && <p role="alert" className={s.error}>{error}</p>}
            {aviso && <p role="status" className={s.aviso}>{aviso}</p>}
            <button className={`${aula.boton} w-full`} type="submit" disabled={!disponible || enviando}>
              {enviando ? (recuperar ? 'Enviando…' : 'Entrando…') : (recuperar ? 'Enviar enlace' : 'Entrar a mi aula')}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
        </section>
        <p data-entrada className={s.ayuda}>¿Necesitas ayuda? <a href={waLink('Hola, necesito ayuda para entrar a mi aula de Maje Nails Academy.')}>Escríbenos por WhatsApp</a></p>
      </div>
    </Movimiento>
  );
}
