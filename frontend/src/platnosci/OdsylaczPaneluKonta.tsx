// Odsyłacz w postaci przycisku do panelu konta Nexus Home. Otwiera się w nowej karcie,
// żeby rozmowa i praca w Nexusie zostały na miejscu.

import type { ReactNode } from "react";
import { adresPaneluKonta, type SekcjaPaneluKonta } from "../kontoHome";
import { buttonClass } from "../modules/_biuro/ui";

export function OdsylaczPaneluKonta({
  sekcja,
  wariant = "secondary",
  className = "",
  children,
}: {
  sekcja?: SekcjaPaneluKonta;
  wariant?: "primary" | "secondary";
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={adresPaneluKonta(sekcja)} target="_blank" rel="noopener" className={`${buttonClass[wariant]} ${className}`}>
      {children}
    </a>
  );
}
