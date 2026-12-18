"use client";

import { useState } from "react";
import { track } from "@vercel/analytics";
import ScrollReveal from "../ScrollReveal";
import WhatsAppCTA, { BUTTON_BASE, VARIANTS, SIZES } from "./WhatsAppCTA";
import {
  PROGRAMAS_APLICACION,
  EXPERIENCIA_OPCIONES,
  EXPERIENCIA_PRINCIPIANTE,
} from "@/lib/aplicacion";

const FIELD =
  "mt-2 w-full bg-transparent border-b border-spa-cream/30 py-3 text-lg text-spa-cream placeholder:text-spa-cream/35 focus:outline-none focus:border-spa-cream transition-colors";
const LABEL = "block text-[11px] font-semibold uppercase tracking-[0.3em] text-spa-cream/60";

// Formulario de aplicación a las mentorías VIP. Las respuestas llegan por correo
// (/api/aplicacion). Las principiantes no aplican: van a la lista de espera por WhatsApp.
export default function ApplicationForm() {
  const [experiencia, setExperiencia] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | sent
  const [error, setError] = useState("");
  const principiante = experiencia === EXPERIENCIA_PRINCIPIANTE;

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/aplicacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No pudimos enviar tu aplicación.");
      setStatus("sent");
      try {
        track("aplicacion_enviada");
      } catch {
        /* analytics no disponible */
      }
    } catch (err) {
      setError(err.message);
      setStatus("idle");
    }
  }

  return (
    <section id="aplicar" className="bg-spa-espresso text-spa-cream py-20 sm:py-28 scroll-mt-20">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-10 lg:gap-16">
        <ScrollReveal animation="fade-up" className="lg:col-span-5">
          <span className="text-xs font-semibold uppercase tracking-[0.3em] text-spa-mocha/70">
            Mentorías VIP
          </span>
          <h2 className="font-display uppercase leading-[0.95] tracking-tight text-[clamp(2.2rem,6vw,4.5rem)] mt-4">
            Aplica a tu mentoría
          </h2>
          <p className="mt-6 text-lg text-spa-cream/75 leading-relaxed max-w-md">
            Cuéntanos quién eres y qué programa te interesa. Mariajesus revisa cada
            aplicación y te contacta por WhatsApp.
          </p>
        </ScrollReveal>

        <ScrollReveal animation="fade-up" className="lg:col-span-7">
          {status === "sent" ? (
            <div role="status" className="border border-spa-cream/15 p-8 sm:p-10">
              <p className="font-serif italic text-3xl">Aplicación enviada.</p>
              <p className="mt-4 text-spa-cream/75 text-lg">
                Gracias. Mariajesus revisará tu aplicación y te escribirá por WhatsApp.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-x-8 gap-y-8">
              <label className="sm:col-span-2">
                <span className={LABEL}>Nombre</span>
                <input name="nombre" required minLength={2} maxLength={100} autoComplete="name" className={FIELD} />
              </label>
              <label>
                <span className={LABEL}>WhatsApp (con código de país)</span>
                <input name="whatsapp" type="tel" required maxLength={30} autoComplete="tel" placeholder="+1 321 000 0000" className={FIELD} />
              </label>
              <label>
                <span className={LABEL}>Correo (opcional)</span>
                <input name="email" type="email" maxLength={120} autoComplete="email" className={FIELD} />
              </label>
              <label>
                <span className={LABEL}>Programa que te interesa</span>
                <select name="programa" required defaultValue="" className={`${FIELD} [&>option]:text-spa-espresso`}>
                  <option value="" disabled>Elige uno</option>
                  {PROGRAMAS_APLICACION.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className={LABEL}>Años de experiencia</span>
                <select
                  name="experiencia"
                  required
                  value={experiencia}
                  onChange={(e) => setExperiencia(e.target.value)}
                  className={`${FIELD} [&>option]:text-spa-espresso`}
                >
                  <option value="" disabled>Elige una opción</option>
                  {EXPERIENCIA_OPCIONES.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </label>

              <div className="sm:col-span-2" aria-live="polite">
                {principiante ? (
                  <div className="border border-spa-cream/15 p-6 sm:p-8">
                    <p className="text-lg text-spa-cream/85 leading-relaxed">
                      Las mentorías VIP son para manicuristas que ya trabajan. Estamos
                      preparando un programa grabado para quienes empiezan: entra en la
                      lista de espera y te avisamos cuando abra.
                    </p>
                    <div className="mt-6">
                      <WhatsAppCTA messageKey="listaEspera" variant="light" size="md">
                        Unirme a la lista de espera
                      </WhatsAppCTA>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="submit"
                      disabled={status === "sending"}
                      className={`${BUTTON_BASE} ${VARIANTS.light} ${SIZES.lg} disabled:opacity-60`}
                    >
                      {status === "sending" ? "Enviando…" : "Enviar aplicación"}
                    </button>
                    {error && (
                      <p role="alert" className="mt-4 text-spa-blush">
                        {error}
                      </p>
                    )}
                  </>
                )}
              </div>
            </form>
          )}
        </ScrollReveal>
      </div>
    </section>
  );
}
