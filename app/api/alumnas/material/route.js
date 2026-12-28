import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { materialAutorizado } from '@/lib/alumnas/acceso';
import { idProgramaValido } from '@/lib/alumnas/materiales';
import { leerMatricula, leerPrograma, uidDeSesion, urlFirmadaMaterial } from '@/lib/alumnas/servidor';

export async function GET(req) {
  const uid = await uidDeSesion();
  if (!uid) return NextResponse.json({ error: 'Inicia sesión' }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const programId = searchParams.get('programa');
  const path = searchParams.get('archivo');
  if (!idProgramaValido(programId) || !path) return NextResponse.json({ error: 'Petición incompleta' }, { status: 400 });

  const [matricula, programa] = await Promise.all([leerMatricula(uid, programId), leerPrograma(programId)]);
  const acceso = materialAutorizado(matricula, programa, path, new Date());
  if (!acceso) return NextResponse.json({ error: 'No tienes acceso a este material' }, { status: 403 });
  const { material, individual } = acceso;

  if (material.tipo === 'pdf') {
    const ref = individual ? adminDb.collection('enrollments').doc(`${uid}_${programId}`) : adminDb.collection('programs').doc(programId);
    const partes = await adminDb.getAll(...Array.from({ length: material.partes }, (_, i) =>
      ref.collection('archivos').doc(`${material.id}_${i}`)));
    if (partes.some(p => !p.exists)) return NextResponse.json({ error: 'El archivo ya no está disponible.' }, { status: 404 });
    return new Response(Buffer.concat(partes.map(p => p.data().bytes)), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="guia.pdf"; filename*=UTF-8''${encodeURIComponent(material.title).replace(/'/g, '%27')}.pdf`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // Compatibilidad con archivos ya alojados en Firebase Storage.
  const respuesta = NextResponse.redirect(await urlFirmadaMaterial(path));
  respuesta.headers.set('Cache-Control', 'private, no-store');
  return respuesta;
}
