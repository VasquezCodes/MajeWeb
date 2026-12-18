import { redirect } from 'next/navigation';
import { diasRestantes } from '@/lib/alumnas/acceso';
import { programasDeAlumna, uidDeSesion } from '@/lib/alumnas/servidor';
import { waLink } from '@/lib/whatsapp';
import { cerrarSesion } from './acciones';

const fecha = (d) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/New_York' });

export default async function MisProgramasPage() {
  const uid = await uidDeSesion();
  if (!uid) redirect('/alumnas/login');

  const programas = await programasDeAlumna(uid);
  const ahora = new Date();

  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
      <header className="flex items-start justify-between gap-6">
        <h1 className="font-display text-5xl uppercase leading-none sm:text-7xl">Mis programas</h1>
        <form action={cerrarSesion}>
          <button className="mt-2 text-sm underline underline-offset-4 hover:no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">
            Cerrar sesión
          </button>
        </form>
      </header>

      {programas.length === 0 ? (
        <section className="mt-12 border-t-2 border-black pt-6">
          <p className="max-w-prose text-lg">
            Todavía no tienes programas. Cuando compres una mentoría, aparecerá aquí con su material.
          </p>
          <a
            href={waLink('Hola 👋 Ya compré y no veo mi programa en la plataforma de alumnas.')}
            className="mt-4 inline-block text-sm underline underline-offset-4 hover:no-underline"
          >
            ¿Ya compraste? Escríbenos por WhatsApp
          </a>
        </section>
      ) : (
        <ul className="mt-12">
          {programas.map((p) => {
            const dias = diasRestantes(p.expiresAt, ahora);
            const vigente = dias > 0;
            return (
              <li key={p.id} className="grid gap-6 border-t-2 border-black py-8 sm:grid-cols-[1fr_auto]">
                <div className={vigente ? '' : 'text-brand-gray'}>
                  <h2 className="font-display text-3xl uppercase leading-tight">{p.title}</h2>
                  {vigente ? (
                    p.materials.length > 0 ? (
                      <ul className="mt-4 space-y-2">
                        {p.materials.map((m) => (
                          <li key={m.path}>
                            <a
                              href={`/api/alumnas/material?programa=${encodeURIComponent(p.id)}&archivo=${encodeURIComponent(m.path)}`}
                              className="underline underline-offset-4 hover:no-underline"
                            >
                              Descargar {m.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-4">Este programa aún no tiene material descargable.</p>
                    )
                  ) : (
                    <p className="mt-4">
                      Tu acceso terminó el {fecha(p.expiresAt)}.{' '}
                      <a
                        href={waLink(`Hola 👋 Quiero renovar mi acceso a ${p.title}.`)}
                        className="text-black underline underline-offset-4 hover:no-underline"
                      >
                        Escríbenos para renovarlo
                      </a>
                    </p>
                  )}
                </div>
                <div className={`sm:text-right ${vigente ? '' : 'text-brand-gray'}`}>
                  <p className="font-display text-6xl leading-none sm:text-7xl">{dias}</p>
                  <p className="mt-1 text-sm">{vigente ? `${dias === 1 ? 'día' : 'días'} de acceso` : 'Acceso vencido'}</p>
                  {vigente && <p className="text-sm text-brand-gray-dark">hasta el {fecha(p.expiresAt)}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
