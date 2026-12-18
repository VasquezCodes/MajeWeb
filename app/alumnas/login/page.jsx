'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '@/lib/firebaseAuth';

const campo =
  'mt-1 block w-full border-2 border-black px-3 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2';

export default function LoginAlumnasPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setError('');
    setAviso('');
    setEnviando(true);
    try {
      const { user } = await signInWithEmailAndPassword(auth, email, password);
      const res = await fetch('/api/alumnas/sesion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: await user.getIdToken() }),
      });
      // La sesión vive en la cookie del servidor; el navegador no guarda la de Firebase
      await signOut(auth);
      if (!res.ok) throw new Error('sesion');
      router.replace('/alumnas');
    } catch (err) {
      setError(
        err.code === 'auth/too-many-requests'
          ? 'Demasiados intentos. Espera unos minutos o restablece tu contraseña.'
          : err.message === 'sesion'
            ? 'No pudimos abrir tu sesión. Inténtalo de nuevo.'
            : 'El email o la contraseña no son correctos.'
      );
      setEnviando(false);
    }
  }

  async function restablecer() {
    setError('');
    setAviso('');
    if (!email) {
      setError('Escribe tu email y vuelve a pulsar «Olvidé mi contraseña».');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email, { url: `${window.location.origin}/alumnas/login` });
    } catch {
      // No se revela si el email existe
    }
    setAviso(`Si ${email} tiene acceso, te llegará un correo para elegir una contraseña nueva.`);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <h1 className="font-display text-5xl uppercase leading-none sm:text-6xl">Área de alumnas</h1>
      <p className="mt-4 text-lg">Entra con el email con el que compraste.</p>

      <form onSubmit={entrar} className="mt-10 space-y-5" noValidate>
        <label className="block text-sm font-medium">
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value.trim())}
            className={campo}
          />
        </label>
        <label className="block text-sm font-medium">
          Contraseña
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={campo}
          />
        </label>

        <p role="alert" className="min-h-[1.5rem] text-sm font-medium">{error || aviso}</p>

        <button
          type="submit"
          disabled={enviando || !email || !password}
          className="w-full bg-black px-6 py-4 font-display text-xl uppercase tracking-wide text-white transition-opacity disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
        >
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>

      <button
        type="button"
        onClick={restablecer}
        className="mt-6 self-start text-sm underline underline-offset-4 hover:no-underline"
      >
        Olvidé mi contraseña
      </button>
    </main>
  );
}
