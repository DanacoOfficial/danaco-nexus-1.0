// Pola przed kasą (S29), za przełącznikiem akceptacji regulaminu (Z37): akceptacja regulaminu
// z numerem wersji i żądanie rozpoczęcia usługi przed upływem 14 dni na odstąpienie od umowy.
//
// Brzmienie obu pól przychodzi z serwera (`zgody_kasy` w `GET /api/platnosci/plany`) i dokładnie ten
// tekst serwer zapisuje w rejestrze zgód. Wzorzec jak w formularzu rejestracji (S28): błąd stoi przy
// polach, pole dostaje `aria-invalid` i fokus, a zaznaczenie zdejmuje błąd.

import type { RefObject } from "react";
import type { ZgodyKasy, ZgodyZakupu } from "./api";

export const BLAD_ZGOD =
  "Zaznacz oba pola: akceptację regulaminu i zgodę na rozpoczęcie usługi od razu. Bez nich nie przejdziemy do płatności.";

const POLE = "mt-0.5 size-4 shrink-0 accent-[var(--accent)]";

export function ZgodyPrzedKasa({
  zgody,
  wartosci,
  blad,
  poleRegulaminu,
  poleWykonania,
  onZmiana,
}: {
  zgody: ZgodyKasy;
  wartosci: ZgodyZakupu;
  blad: string;
  poleRegulaminu: RefObject<HTMLInputElement | null>;
  poleWykonania: RefObject<HTMLInputElement | null>;
  onZmiana: (wartosci: ZgodyZakupu) => void;
}) {
  const opis = blad ? "zgody-kasy-blad zgody-kasy-dokumenty" : "zgody-kasy-dokumenty";
  return (
    <section aria-labelledby="zgody-kasy-naglowek" className="rounded-3xl border border-line bg-raised/40 p-5 md:p-6">
      <h2 id="zgody-kasy-naglowek" className="font-heading text-lg">
        Przed płatnością
      </h2>
      <div className="mt-3 flex flex-col gap-3">
        <label className="flex items-start gap-3 text-sm text-fg">
          <input
            ref={poleRegulaminu}
            type="checkbox"
            checked={wartosci.akceptacja_regulaminu}
            onChange={(zdarzenie) => onZmiana({ ...wartosci, akceptacja_regulaminu: zdarzenie.target.checked })}
            aria-invalid={blad && !wartosci.akceptacja_regulaminu ? true : undefined}
            aria-describedby={opis}
            className={POLE}
          />
          <span>{zgody.regulamin}</span>
        </label>
        <label className="flex items-start gap-3 text-sm text-fg">
          <input
            ref={poleWykonania}
            type="checkbox"
            checked={wartosci.natychmiastowe_wykonanie}
            onChange={(zdarzenie) => onZmiana({ ...wartosci, natychmiastowe_wykonanie: zdarzenie.target.checked })}
            aria-invalid={blad && !wartosci.natychmiastowe_wykonanie ? true : undefined}
            aria-describedby={opis}
            className={POLE}
          />
          <span>{zgody.wykonanie}</span>
        </label>
        {blad && (
          <p
            id="zgody-kasy-blad"
            role="alert"
            className="rounded-lg border border-line-strong bg-danger-soft px-3 py-2 text-sm text-fg"
          >
            {blad}
          </p>
        )}
        <p id="zgody-kasy-dokumenty" className="text-sm text-muted">
          Przeczytaj{" "}
          <a href="/portal/regulamin" target="_blank" rel="noopener" className="odsylacz-w-tekscie">
            regulamin
          </a>
          . Jak przetwarzamy dane, opisuje{" "}
          <a href="/portal/prywatnosc" target="_blank" rel="noopener" className="odsylacz-w-tekscie">
            polityka prywatności
          </a>
          .
        </p>
      </div>
    </section>
  );
}
