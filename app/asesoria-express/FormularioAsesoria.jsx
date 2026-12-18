"use client";

import { useState } from "react";

const CAMPO =
  "mt-2 w-full rounded-xl border border-spa-sand bg-white px-4 py-3 text-spa-espresso focus:outline-none focus-visible:ring-2 focus-visible:ring-spa-clay";

const EXPERIENCIA = ["Estoy empezando", "Ya trabajo con clientas", "Tengo mi propio salón o estudio"];

export default function FormularioAsesoria({ precio }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const res = await fetch("/api/asesoria-express/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      window.location.href = data.url;
    } catch (err) {
      setError(err.message || "No se pudo iniciar el pago. Inténtalo de nuevo.");
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="grid gap-6 sm:grid-cols-2">
      <label className="block">
        Nombre
        <input name="nombre" required maxLength={100} autoComplete="name" className={CAMPO} />
      </label>
      <label className="block">
        Correo
        <input name="email" type="email" required maxLength={200} autoComplete="email" className={CAMPO} />
      </label>
      <label className="block">
        WhatsApp
        <input name="whatsapp" type="tel" required maxLength={40} autoComplete="tel" className={CAMPO} />
      </label>
      <label className="block">
        País donde trabajas
        <input name="pais" required maxLength={60} autoComplete="country-name" className={CAMPO} />
      </label>
      <label className="block sm:col-span-2">
        ¿En qué punto estás?
        <select name="experiencia" required defaultValue="" className={CAMPO}>
          <option value="" disabled>Elige una opción</option>
          {EXPERIENCIA.map((op) => <option key={op}>{op}</option>)}
        </select>
      </label>
      <label className="block sm:col-span-2">
        ¿Qué dudas quieres resolver con Mariajesus?
        <textarea name="dudas" required maxLength={500} rows={5} className={CAMPO} />
        <span className="mt-1 block text-sm text-spa-mocha">Hasta 500 caracteres.</span>
      </label>

      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={enviando}
          className="w-full sm:w-auto rounded-full bg-spa-espresso text-spa-cream px-8 py-4 font-medium hover:bg-spa-taupe transition-colors disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-spa-clay"
        >
          {enviando ? "Abriendo pago…" : `Pagar ${precio}`}
        </button>
        {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      </div>
    </form>
  );
}
