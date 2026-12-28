'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Plus } from 'lucide-react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { PROGRAMAS } from '@/lib/alumnas/programas';
import { claseProxima } from '@/lib/presencial';
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const formularioInicial = {
  clientName: '', clientEmail: '', clientPhone: '', serviceName: '', bookingDate: '',
  programId: '', courseId: '', amountPaid: '', notes: '', paymentMethod: 'zelle', paymentVerified: false,
};

function avisosReserva(estado) {
  if (!estado) return '';
  const avisos = [];
  if (estado.access === 'review') avisos.push('Revisa la matrícula y el correo de acceso en Alumnas.');
  if (estado.access === 'email_pending') avisos.push('Matrícula confirmada. Falta enviar el correo de acceso.');
  if (estado.access === 'pending') avisos.push('Matrícula pendiente de confirmación.');
  if (estado.email !== 'sent') avisos.push('El envío del recibo está pendiente de confirmación.');
  if (['review', 'unavailable'].includes(estado.ownerEmail)) avisos.push('Revisa el aviso por correo a administración.');
  if (estado.saveFailed) avisos.push('No se pudo actualizar el estado de la reserva en la agenda.');
  return avisos.join(' ');
}

export function AvisoDeReserva({ booking }) {
  const aviso = avisosReserva(booking.processing);
  if (!aviso) return null;
  return (
    <div className="mt-2 flex gap-2 text-xs text-amber-900">
      <AlertTriangle size={15} className="shrink-0" aria-hidden="true" />
      <span>
        {aviso} {booking.programId && <Link href="/admin/alumnas" className="underline">Ver alumnas</Link>}
        <span className="mt-1 block break-all">Orden {booking.orderId}</span>
      </span>
    </div>
  );
}

export default function RegistroManual({ adminFetch, alRegistrar }) {
  const [actionLoading, setActionLoading] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState(formularioInicial);
  const [clases, setClases] = useState([]);
  const [errorClases, setErrorClases] = useState(false);
  const libre = manualForm.programId === 'custom';
  const programa = PROGRAMAS[manualForm.programId];
  const actualizarFormulario = cambios => setManualForm(actual => ({
    ...actual, paymentVerified: false, ...cambios,
  }));

  // Una clase grupal ocupa un cupo en su propia fecha, sin bloquear la agenda individual.
  useEffect(() => {
    if (!showManualModal || !libre) return;
    return onSnapshot(collection(db, 'presencial_courses'), snapshot => {
      const cursos = snapshot.docs.map(doc => claseProxima({ ...doc.data(), id: doc.id }));
      setClases(cursos.filter(curso => curso && !curso.isFull).sort((a, b) => a.startDate.localeCompare(b.startDate)));
      setErrorClases(false);
    }, () => {
      setClases([]);
      setErrorClases(true);
    });
  }, [showManualModal, libre]);

  const handleManualBookingSubmit = async (event) => {
    event.preventDefault();
    if (actionLoading || !manualForm.paymentVerified || !manualForm.programId) return;
    const centavos = Math.round(Number(manualForm.amountPaid) * 100);
    if (!Number.isSafeInteger(centavos) || centavos <= 0) return alert('Ingresa el importe total en USD.');
    setActionLoading(true);
    try {
      const payload = {
        ...manualForm,
        programId: libre ? null : manualForm.programId,
        courseId: manualForm.courseId || null,
        bookingDate: manualForm.bookingDate || null,
        paymentType: 'full', amountPaid: centavos, totalPrice: centavos,
      };
      const res = await adminFetch('/api/admin/manual-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error || 'No se pudo confirmar la reserva.');
      const aviso = avisosReserva(data.processing);
      const mensajes = [
        data.processing?.access === 'complete' && 'Matrícula confirmada.',
        data.processing?.email === 'sent' && 'Recibo enviado por correo.',
        aviso,
        aviso && 'No vuelvas a registrar el pago.',
      ];
      setShowManualModal(false);
      setManualForm(formularioInicial);
      alRegistrar({
        title: data.repeated ? 'Este pago ya estaba registrado' : 'Pago registrado',
        description: mensajes.filter(Boolean).join(' '),
        warning: Boolean(aviso),
      });
    } catch {
      alert('No se pudo confirmar el registro. Vuelve a intentarlo desde este formulario para evitar duplicados.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <>
      <button className="adm-btn-primary" onClick={() => {
        if (!manualForm.requestId) setManualForm({ ...formularioInicial, requestId: crypto.randomUUID() });
        setShowManualModal(true);
      }}>
        <Plus size={15} />
        Registrar pago manual
      </button>
      <Dialog open={showManualModal} onOpenChange={open => { if (!actionLoading) setShowManualModal(open); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle style={{ fontFamily: 'Playfair Display, serif', fontSize: '1.2rem' }}>
              Registrar pago manual
            </DialogTitle>
            <DialogDescription>
              Registra un pago completo que ya recibiste. Usaremos el correo de la alumna para enviar el comprobante.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleManualBookingSubmit}>
            <fieldset className="min-w-0 space-y-4" disabled={actionLoading}>
              <div className="adm-dialog-section">
                <p className="adm-dialog-section-title">Datos de la alumna</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="manual-name">Nombre completo</Label>
                    <Input id="manual-name" className="mt-1" required value={manualForm.clientName}
                      onChange={e => actualizarFormulario({ clientName: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="manual-phone">Teléfono (opcional)</Label>
                    <Input id="manual-phone" className="mt-1" type="tel" value={manualForm.clientPhone}
                      onChange={e => actualizarFormulario({ clientPhone: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="manual-email">Correo de la alumna</Label>
                    <Input id="manual-email" className="mt-1" type="email" required value={manualForm.clientEmail}
                      onChange={e => actualizarFormulario({ clientEmail: e.target.value })} />
                  </div>
                </div>
              </div>

              <div className="adm-dialog-section">
                <p className="adm-dialog-section-title">Servicio y fecha</p>
                <Label htmlFor="manual-program">Programa o servicio</Label>
                <Select required value={manualForm.programId} onValueChange={programId => actualizarFormulario({
                  programId, courseId: '', serviceName: '', bookingDate: '', amountPaid: '', paymentMethod: 'zelle',
                })}>
                  <SelectTrigger id="manual-program" className="mt-1">
                    <SelectValue placeholder="Selecciona un programa o servicio" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PROGRAMAS).map(([id, item]) => (
                      <SelectItem key={id} value={id}>{item.title}</SelectItem>
                    ))}
                    <SelectItem value="custom">Servicio libre (sin matrícula)</SelectItem>
                  </SelectContent>
                </Select>
                {programa && (
                  <p className="mt-2 text-sm text-zinc-700">
                    El pago verificado por Zelle da acceso a {programa.title} por {programa.accessDays} días con el correo indicado.
                  </p>
                )}
                {libre && (
                  <>
                    {errorClases && <p className="mt-2 text-sm text-amber-900">No se pudieron consultar las clases grupales.</p>}
                    {(clases.length > 0 || manualForm.courseId) && (
                      <div className="mt-3">
                        <Label htmlFor="manual-group">Clase grupal (opcional)</Label>
                        <Select value={manualForm.courseId || 'none'} onValueChange={id => {
                          const curso = clases.find(item => item.id === id);
                          actualizarFormulario({
                            courseId: curso?.id || '', serviceName: curso?.title || '',
                            bookingDate: curso?.startDate || '', amountPaid: curso ? (curso.price / 100).toFixed(2) : '',
                          });
                        }}>
                          <SelectTrigger id="manual-group" className="mt-1"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Sin clase grupal</SelectItem>
                            {clases.map(curso => (
                              <SelectItem key={curso.id} value={curso.id}>{curso.title} · {curso.dates}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    {!manualForm.courseId && (
                      <div className="mt-3">
                        <Label htmlFor="manual-service">Nombre del servicio</Label>
                        <Input id="manual-service" className="mt-1" required value={manualForm.serviceName}
                          onChange={e => actualizarFormulario({ serviceName: e.target.value })} />
                      </div>
                    )}
                  </>
                )}
                {manualForm.courseId ? (
                  <p className="mt-2 text-sm text-zinc-700">Se reservará un cupo en la clase sin bloquear la agenda individual.</p>
                ) : (
                  <div className="mt-3">
                    <Label htmlFor="manual-date">Fecha de la reserva (opcional)</Label>
                    <Input id="manual-date" className="mt-1" type="date" value={manualForm.bookingDate}
                      onChange={e => actualizarFormulario({ bookingDate: e.target.value })} />
                    <p className="mt-1 text-xs text-zinc-600">Si seleccionas una fecha, se bloqueará ese día en la agenda individual.</p>
                  </div>
                )}
              </div>

              <div className="adm-dialog-section" style={{ background: 'rgba(122,173,138,0.06)', borderColor: 'rgba(122,173,138,0.25)' }}>
                <p className="adm-dialog-section-title">Pago completo</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="manual-method">Método de pago</Label>
                    <Select value={manualForm.paymentMethod} disabled={!libre}
                      onValueChange={paymentMethod => actualizarFormulario({ paymentMethod })}>
                      <SelectTrigger id="manual-method" className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="zelle">Zelle</SelectItem>
                        {libre && <SelectItem value="cash">Efectivo</SelectItem>}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="manual-paid">Total recibido (USD)</Label>
                    <Input id="manual-paid" className="mt-1" type="number" min="0.01" step="0.01" placeholder="0.00"
                      required readOnly={Boolean(manualForm.courseId)} value={manualForm.amountPaid}
                      onChange={e => actualizarFormulario({ amountPaid: e.target.value })} />
                  </div>
                </div>
                <div className="mt-3">
                  <Label htmlFor="manual-notes">Notas internas (opcional)</Label>
                  <Input id="manual-notes" className="mt-1" value={manualForm.notes}
                    onChange={e => setManualForm({ ...manualForm, notes: e.target.value })} />
                </div>
                <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm font-medium">
                  <input type="checkbox" required className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-800"
                    checked={manualForm.paymentVerified}
                    onChange={e => actualizarFormulario({ paymentVerified: e.target.checked })} />
                  {manualForm.paymentMethod === 'zelle' ? 'Verifiqué en Zelle que recibí el pago total.' : 'Recibí el pago total en efectivo.'}
                </label>
              </div>
            </fieldset>

            <DialogFooter className="mt-4 gap-2">
              <Button type="button" variant="outline" disabled={actionLoading}
                onClick={() => { setShowManualModal(false); setManualForm(formularioInicial); }}>
                Cancelar
              </Button>
              <Button type="submit"
                disabled={actionLoading || !manualForm.programId || !manualForm.paymentVerified}
                style={{ background: 'var(--adm-rose-dk)', color: '#fff' }}
              >
                {actionLoading ? 'Procesando...' : programa ? 'Registrar y matricular' : 'Registrar pago'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
