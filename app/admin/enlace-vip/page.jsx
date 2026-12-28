'use client';

import Link from 'next/link';
import { useState } from 'react';
import AdminProtectedRoute from '@/components/AdminProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { PLANES, PLAN_POR_DEFECTO, formatoUSD } from '@/lib/pagos.mjs';

function SelectorEnlace() {
  const { user } = useAuth();
  const [plan, setPlan] = useState(PLAN_POR_DEFECTO);
  const [enlace, setEnlace] = useState('');
  const [aviso, setAviso] = useState('');
  const [cargando, setCargando] = useState(false);

  async function obtener(e) {
    e.preventDefault();
    setAviso('');
    setCargando(true);
    try {
      const res = await fetch('/api/reserva-vip/enlace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEnlace(data.url);
    } catch {
      setAviso('No se pudo obtener el enlace. Revisa tu sesión e inténtalo de nuevo.');
    } finally {
      setCargando(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      setAviso('Enlace copiado.');
    } catch {
      setAviso('Selecciona y copia el enlace del campo anterior.');
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-12">
      <div className="max-w-lg mx-auto bg-white rounded-2xl shadow p-8 space-y-6">
        <Link className="inline-block text-sm text-gray-700 hover:underline" href="/admin/dashboard">← Volver al panel</Link>
        <h1 className="text-2xl font-bold">Enlace de pago VIP</h1>
        <p className="text-gray-600">Cada enlace cobra el programa completo. El total es el mismo con tarjeta y en cuotas.</p>
        <form onSubmit={obtener} className="space-y-4">
          <label className="block">
            Programa
            <select value={plan} disabled={cargando} onChange={(e) => {
              setPlan(e.target.value);
              setEnlace('');
              setAviso('');
            }} className="mt-1 w-full border rounded-lg px-3 py-2">
              {Object.entries(PLANES).map(([id, programa]) => (
                <option key={id} value={id}>{programa.titulo} · {formatoUSD(programa.totalCentavos)} USD</option>
              ))}
            </select>
          </label>
          {!enlace && <button type="submit" disabled={cargando} className="w-full bg-black text-white rounded-lg py-3 font-medium">
            {cargando ? 'Cargando…' : 'Mostrar enlace'}
          </button>}
        </form>
        {enlace && (
          <div className="space-y-2">
            <input aria-label="Enlace de pago" readOnly value={enlace} onFocus={(e) => e.target.select()} className="w-full border rounded-lg px-3 py-2 text-sm" />
            <button type="button" onClick={copiar} className="w-full bg-black text-white rounded-lg py-3 font-medium">Copiar enlace</button>
          </div>
        )}
        <p role="status">{aviso}</p>
      </div>
    </main>
  );
}

export default function EnlaceVipPage() {
  return <AdminProtectedRoute><SelectorEnlace /></AdminProtectedRoute>;
}
