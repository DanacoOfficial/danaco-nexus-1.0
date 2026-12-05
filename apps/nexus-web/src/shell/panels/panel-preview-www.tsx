// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/panels/panel-preview-www.tsx
// Responsibility:   Implements panel-preview-www.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Panel „podglad-www”: podgląd strony z inspekcją (szkic strony, plik HTML projektu Kodu)
// albo przeglądarka agenta na żywo (adres z przedrostkiem `na-zywo:`, context-panels.tsx).

import { useCallback, useEffect, useState } from "react";
import { rozbierzAdresPodgladu, tekstDolaczenia } from "../../components/preview-www/address-preview";
import { NarzedziaInspekcji } from "../../components/preview-www/tools-inspection";
import { PodgladWww } from "../../components/preview-www/preview-www";
import { PrzegladarkaNaZywo } from "../../components/preview-www/browser-on-live";
import type { DolaczenieDoRozmowy } from "../../components/preview-www/types";
import type { ZawartoscPanelu } from "./model";
import { zalacznikZDolaczenia } from "../attachment-to-conversations";
import { PRZEDROSTEK_NA_ZYWO, czyNaZywo, useOtwieraniePaneli } from "./context-panels";

export interface PanelPodgladuWwwProps {
  zawartosc: Extract<ZawartoscPanelu, { rodzaj: "preview-www" }>;
}

function Komunikat({ tekst }: { tekst: string }) {
  return (
    <p role="status" className="p-4 text-sm text-muted">
      {tekst}
    </p>
  );
}

/** Zaznaczony element, „Popraw ten element” i zrzut podglądu trafiają do pola wiadomości rozmowy w oknie (obraz jako plik). */
function useDolaczanie(): (dane: DolaczenieDoRozmowy) => void {
  const panele = useOtwieraniePaneli();
  const dolacz = panele?.dolaczDoRozmowy;
  return useCallback(
    (dane) => {
      const zalacznik = zalacznikZDolaczenia(dane);
      // Bez obrazu wywołanie zostaje takie jak dla samego tekstu (kontrakt zgodny wstecz).
      if (zalacznik) dolacz?.(tekstDolaczenia(dane), undefined, zalacznik);
      else dolacz?.(tekstDolaczenia(dane));
    },
    [dolacz],
  );
}

/** Adres z sesją aplikacji zamieniany na adres z podpisem: ramka w piaskownicy nie niesie ciasteczek. */
function useAdresPodpisany(projekt: string | null): { korzen: string | null; blad: boolean } {
  const [wynik, setWynik] = useState<{ projekt: string; korzen: string } | "blad" | null>(null);
  useEffect(() => {
    if (projekt === null) return;
    const przerwij = new AbortController();
    setWynik(null);
    void fetch(`/api/kod/projects/${encodeURIComponent(projekt)}/preview-address`, { signal: przerwij.signal, credentials: "same-origin" })
      .then((odpowiedz) => (odpowiedz.ok ? (odpowiedz.json() as Promise<{ adres?: string }>) : null))
      .then((dane) => setWynik(dane?.adres ? { projekt, korzen: dane.adres } : "blad"))
      .catch(() => {
        if (!przerwij.signal.aborted) setWynik("blad");
      });
    return () => przerwij.abort();
  }, [projekt]);
  if (projekt === null) return { korzen: null, blad: false };
  if (wynik === "blad") return { korzen: null, blad: true };
  return { korzen: wynik && wynik.projekt === projekt ? wynik.korzen : null, blad: false };
}

function PodgladStrony({ adres }: { adres: string }) {
  const rozbior = rozbierzAdresPodgladu(adres);
  const naDolacz = useDolaczanie();
  const podpis = useAdresPodpisany(rozbior?.rodzaj === "projektKodu" ? rozbior.projekt : null);

  if (!rozbior) {
    return (
      <div>
        <Komunikat tekst="Ten adres nie jest stroną z projektu ani szkicem strony." />
        <p className="break-all px-4 text-xs text-muted">{adres}</p>
      </div>
    );
  }
  const korzen = rozbior.rodzaj === "podpisany" ? rozbior.korzen : podpis.korzen;
  if (podpis.blad) return <Komunikat tekst="Nie udało się otworzyć podglądu projektu. Odśwież okno i spróbuj ponownie." />;
  if (!korzen) return <Komunikat tekst="Wczytywanie podglądu…" />;
  return (
    <PodgladWww
      key={`${korzen}${rozbior.sciezka}${rozbior.urzadzenie}`}
      tytul="Podgląd strony"
      korzen={korzen}
      sciezka={rozbior.sciezka || undefined}
      urzadzenie={rozbior.urzadzenie}
      naDolaczDoRozmowy={naDolacz}
      className="size-full"
    />
  );
}

/** Przeglądarka agenta na żywo: obraz, konsola, sieć i inspektor; sesja jest jedna na konto. */
function NaZywo({ adres }: { adres: string }) {
  const naDolacz = useDolaczanie();
  const adresStrony = adres.slice(PRZEDROSTEK_NA_ZYWO.length).trim();
  return (
    <div className="size-full overflow-y-auto p-2">
      <PrzegladarkaNaZywo
        adresPoczatkowy={adresStrony || undefined}
        renderujNarzedzia={(zrodlo) => <NarzedziaInspekcji zrodlo={zrodlo} naDolaczDoRozmowy={naDolacz} />}
      />
    </div>
  );
}

export function PanelPodgladuWww({ zawartosc }: PanelPodgladuWwwProps) {
  return czyNaZywo(zawartosc.adres) ? <NaZywo adres={zawartosc.adres} /> : <PodgladStrony adres={zawartosc.adres} />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
