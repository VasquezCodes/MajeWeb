// Descarga de material: comprueba en el servidor que la alumna tiene ese programa vigente
// y redirige a una URL firmada de Firebase Storage que caduca en 5 minutos.
import { NextResponse } from 'next/server';
import { puedeDescargar } from '@/lib/alumnas/acceso';
import { leerMatricula, leerPrograma, uidDeSesion, urlFirmadaMaterial } from '@/lib/alumnas/servidor';

export async function GET(req) {
  const uid = await uidDeSesion();
  if (!uid) return NextResponse.json({ error: 'Inicia sesión' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const programId = searchParams.get('programa');
  const path = searchParams.get('archivo');
  if (!programId || !path || programId.includes('/')) {
    return NextResponse.json({ error: 'Petición incompleta' }, { status: 400 });
  }

  const [matricula, programa] = await Promise.all([leerMatricula(uid, programId), leerPrograma(programId)]);
  if (!programa || !puedeDescargar(matricula, programa, path, new Date())) {
    return NextResponse.json({ error: 'No tienes acceso a este material' }, { status: 403 });
  }

  return NextResponse.redirect(await urlFirmadaMaterial(path));
}
