'use client';

import { useState } from 'react';
import AdminProtectedRoute from '@/components/AdminProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';

// Genera enlaces de reserva VIP con monto personalizado para mandar por WhatsApp.
// El enlace de precio fijo no necesita generarse: es /reserva-vip (o /reserva-vip?plan=presencial).
function GeneradorEnlace() {
  const { user } = useAuth();
  const [plan, setPlan] = useState('online');
  const [monto, setMonto] = useState('');
  const [enlace, setEnlace] = useState('');
  const [error, setError] = useState('');

  async function crear(e) {
    e.preventDefault();
    setError('');
    setEnlace('');
    const res = await fetch('/api/reserva-vip/enlace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ plan, monto: monto.replace(',', '.') }),
    });
    const data = await res.json();
    if (res.ok) setEnlace(data.url);
    else setError(data.error);
  }

  return (
    <main className="min-h-screen bg-gray-50 px-6 py-12">
      <div className="max-w-lg mx-auto bg-white rounded-2xl shadow p-8 space-y-6">
        <h1 className="text-2xl font-bold">Enlace de reserva VIP</h1>
        <p className="text-gray-600">
          Escribe el monto que quieres cobrar de reserva. El enlace sale firmado: si alguien cambia el monto, deja de funcionar.
        </p>
        <form onSubmit={crear} className="space-y-4">
          <label className="block">
            Programa
            <select value={plan} onChange={(e) => setPlan(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2">
              <option value="online">Ruta VIP Online</option>
              <option value="presencial">Método VIP Presencial</option>
            </select>
          </label>
          <label className="block">
            Monto de la reserva (USD)
            <input value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="decimal" required placeholder="350" className="mt-1 w-full border rounded-lg px-3 py-2" />
          </label>
          <button type="submit" className="w-full bg-black text-white rounded-lg py-3 font-medium">Crear enlace</button>
        </form>
        {error && <p role="alert" className="text-red-600">{error}</p>}
        {enlace && (
          <div className="space-y-2">
            <input readOnly value={enlace} onFocus={(e) => e.target.select()} className="w-full border rounded-lg px-3 py-2 text-sm" />
            <button type="button" onClick={() => navigator.clipboard.writeText(enlace)} className="w-full border rounded-lg py-2">
              Copiar enlace
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

export default function EnlaceVipPage() {
  return (
    <AdminProtectedRoute>
      <GeneradorEnlace />
    </AdminProtectedRoute>
  );
}
