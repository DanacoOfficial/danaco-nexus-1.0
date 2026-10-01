// Sekcja witryny: jeden rytm odstępów i opcjonalne tło z pakietu grafik. Na stronie produktu
// sekcja idzie na całą szerokość okna z pasmem w środku (`pelna`); w portalu pasmo daje
// już `<main>`, więc sekcja tylko odmierza rytm.

import type { CSSProperties, ReactNode } from "react";
import { PASMO, useTlo } from "../landing/uzyj";

export function Sekcja({
  id,
  children,
  className = "",
  style,
  pelna = true,
  tlo,
  krycieTla,
  etykieta,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  pelna?: boolean;
  /** Grafika tła z `public/tla` (bez rozszerzenia). */
  tlo?: string;
  krycieTla?: number;
  /** Identyfikator nagłówka sekcji – nazwa obszaru dla czytnika ekranu. */
  etykieta?: string;
}) {
  const styl = useTlo(tlo ?? "", krycieTla);
  const tloKlasa = tlo ? "landing-tlo" : "";
  // Kotwica z menu stawia górną krawędź sekcji tuż pod paskiem (64 px i kreska paska).
  const rytm = pelna ? "py-16 md:py-20" : "py-12 md:py-16";
  return (
    <section
      id={id}
      aria-labelledby={etykieta}
      className={`relative scroll-mt-[calc(4rem+1px+env(safe-area-inset-top))] ${rytm} ${tloKlasa} ${className}`}
      style={tlo ? { ...styl, ...style } : style}
    >
      {pelna ? <div className={PASMO}>{children}</div> : children}
    </section>
  );
}
