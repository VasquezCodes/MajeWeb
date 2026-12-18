"use client";

import { useState } from "react";

const BOTON =
  "w-full flex items-center justify-between gap-4 rounded-2xl px-6 py-4 text-left transition-colors disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-spa-clay";

// Los montos llegan ya calculados por el servidor; aquí solo se muestran.
export default function BotonesPago({ enlace, contado, cuotas, comision }) {
  const [enviando, setEnviando] = useState(null);
  const [error, setError] = useState("");

  async function pagar(enCuotas) {
    setEnviando(enCuotas ? "cuotas" : "contado");
    setError("");
    try {
      const res = await fetch("/api/reserva-vip/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enlace, cuotas: enCuotas }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      window.location.href = data.url;
    } catch (e) {
      setError(e.message || "No se pudo iniciar el pago. Inténtalo de nuevo.");
      setEnviando(null);
    }
  }

  return (
    <div className="mt-10 space-y-3">
      <button type="button" onClick={() => pagar(false)} disabled={!!enviando} className={`${BOTON} bg-spa-cream text-spa-espresso hover:bg-spa-sand`}>
        <span className="font-medium">{enviando === "contado" ? "Abriendo pago…" : "Pagar con tarjeta"}</span>
        <span className="font-serif text-xl">{contado}</span>
      </button>

      <button type="button" onClick={() => pagar(true)} disabled={!!enviando} className={`${BOTON} border border-spa-clay/60 hover:bg-spa-taupe`}>
        <span>
          <span className="block font-medium">{enviando === "cuotas" ? "Abriendo pago…" : "Pagar en cuotas con Klarna o Afterpay"}</span>
          <span className="block text-sm text-spa-sand/70">Incluye {comision} % de comisión por pagar en cuotas</span>
        </span>
        <span className="font-serif text-xl">{cuotas}</span>
      </button>

      {error && <p role="alert" className="text-spa-blush">{error}</p>}
    </div>
  );
}
