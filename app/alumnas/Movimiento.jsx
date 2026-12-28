'use client';

import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';

const sinMovimiento = '(prefers-reduced-motion: no-preference)';

// El HTML siempre nace visible. La animación ocurre una sola vez por vista, nunca al guardar progreso.
export default function Movimiento({ escena, children, ...props }) {
  const raiz = useRef(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add(sinMovimiento, () => {
      const buscar = gsap.utils.selector(raiz.current);
      const entrada = gsap.timeline({ defaults: { ease: 'power3.out', clearProps: 'transform,opacity' } });
      const grupos = buscar('[data-entrada]').slice(0, 9);
      const retrato = buscar('[data-retrato] img');
      const lineas = buscar('[data-trazo]');
      const reflejo = buscar('[data-reflejo]');
      const progreso = buscar('progress');
      if (retrato.length) entrada.from(retrato, { scale: 1.045, duration: .95 }, 0);
      if (reflejo.length) entrada.fromTo(reflejo, { xPercent: -120 }, {
        xPercent: 260, duration: 1.1, ease: 'power2.inOut',
      }, 0);
      if (grupos.length) entrada.from(grupos, {
        y: 17, opacity: .25, duration: .52, stagger: .052,
      }, 0);
      if (lineas.length) entrada.from(lineas, {
        scaleX: 0, transformOrigin: 'left center', duration: .58, stagger: .12, ease: 'power2.inOut',
      }, .18);
      if (progreso.length) entrada.from(progreso, {
        scaleX: 0, transformOrigin: 'left center', duration: .66, stagger: .08,
      }, .22);
    }, raiz);
    return () => media.revert();
  }, [escena]);
  return <main ref={raiz} {...props}>{children}</main>;
}

// Se limita al paso recién marcado. Los adornos nunca interceptan toques.
export function Celebracion({ terminado }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!window.matchMedia(sinMovimiento).matches) return;
    const contexto = gsap.context(() => {
      const puntos = ref.current.children;
      gsap.from(ref.current.parentElement, {
        scale: .7, duration: .38, ease: 'back.out(2.8)', clearProps: 'transform',
      });
      gsap.fromTo(puntos, { x: 0, y: 0, scale: .3, opacity: 1 }, {
        x: i => Math.cos(i * Math.PI / 4) * (terminado ? 44 : 24),
        y: i => Math.sin(i * Math.PI / 4) * (terminado ? 44 : 24),
        scale: 1, duration: .46, ease: 'power3.out',
      });
      gsap.to(puntos, { opacity: 0, delay: .14, duration: .32 });
    }, ref);
    return () => contexto.revert();
  }, [terminado]);
  return <span ref={ref} aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</span>;
}

// Cada cambio cancela la animación anterior, incluso al pulsar varias veces seguidas.
export function useCambioDeMes(calendario, mes) {
  const anterior = useRef(mes);
  useLayoutEffect(() => {
    if (mes === anterior.current) return;
    const direccion = mes > anterior.current ? 1 : -1;
    anterior.current = mes;
    if (!window.matchMedia(sinMovimiento).matches) return;
    const contexto = gsap.context(() => {
      gsap.from(calendario.current, {
        x: 14 * direccion, opacity: .35, ease: 'power3.out', duration: .31, clearProps: 'transform,opacity',
      });
    }, calendario);
    return () => contexto.revert();
  }, [calendario, mes]);
}

export function Progreso({ fraccion }) {
  const barra = useRef(null);
  const anterior = useRef(0);
  useLayoutEffect(() => {
    const desde = anterior.current;
    anterior.current = fraccion;
    if (desde === fraccion || !window.matchMedia(sinMovimiento).matches) return;
    const animacion = gsap.fromTo(barra.current, { scaleX: desde }, {
      scaleX: fraccion, duration: .42, ease: 'power3.out', overwrite: 'auto',
    });
    return () => { animacion.kill(); };
  }, [fraccion]);
  return <span ref={barra} style={{ transform: `scaleX(${fraccion})` }} />;
}
