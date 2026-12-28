"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UserCircleIcon } from "@heroicons/react/24/outline";

// El acceso de alumnas es independiente de la aplicación a mentorías.
// La captación se cubre con los CTAs de cada sección + el botón flotante.
export default function LandingHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-spa-cream/90 backdrop-blur-md border-b border-spa-espresso/10 py-3"
          : "bg-transparent border-b border-transparent py-5"
      }`}
    >
      <div className="relative max-w-[1280px] mx-auto px-5 sm:px-8 flex items-center sm:justify-center">
        {/* Wordmark — color adaptativo: claro sobre el hero oscuro, espresso al hacer scroll */}
        <a href="#top" className="flex items-baseline gap-2 select-none" aria-label="Maje Nails Academy">
          <span
            className={`font-display text-2xl sm:text-3xl tracking-tight leading-none transition-colors duration-500 ${
              scrolled ? "text-spa-espresso" : "text-spa-cream"
            }`}
          >
            MAJE
          </span>
          <span
            className={`hidden sm:block text-[10px] font-semibold uppercase tracking-[0.35em] leading-none transition-colors duration-500 ${
              scrolled ? "text-spa-mocha/70" : "text-spa-cream/60"
            }`}
          >
            Nails Academy
          </span>
        </a>
        <Link href="/alumnas" prefetch={false}
          className={`absolute right-5 sm:right-8 flex items-center gap-1.5 text-sm font-medium rounded-full px-3 py-2 transition-colors ${scrolled ? 'text-spa-espresso hover:bg-spa-sand' : 'text-white bg-spa-espresso/45 hover:bg-spa-espresso/70'}`}>
          <UserCircleIcon aria-hidden="true" className="h-5 w-5" /> Alumnas
        </Link>
      </div>
    </header>
  );
}
