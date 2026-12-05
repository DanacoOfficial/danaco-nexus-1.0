// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/data.ts
// Responsibility:   Implements data.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pobieranie danych portalu: jeden hook dla wszystkich stron (stan wczytywania, błąd, odświeżenie).

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "../api";
import { useDanePoczatkowe } from "../prerender/context";

export interface Zasob<T> {
  dane: T | null;
  blad: string;
  ladowanie: boolean;
  /**
   * Serwer odpowiedział 404 — zasobu naprawdę nie ma. Tylko wtedy strona może prosić
   * wyszukiwarkę o pominięcie adresu; wczytywanie i chwilowy błąd sieci to nie brak treści.
   */
  brak: boolean;
  odswiez: () => void;
}

/**
 * Pobiera dane funkcją ``pobierz`` przy zmianie ``klucz``. Odpowiedzi z nieaktualnych żądań są
 * odrzucane, więc szybka zmiana trasy nie nadpisuje treści nowej strony starą.
 */
export function useZasob<T>(pobierz: () => Promise<T>, klucz: string): Zasob<T> {
  // Strona z prerenderu dostaje treść od razu (serwer i pierwszy render hydratacji), bez pobierania.
  const { dane: poczatkowe, zuzyj } = useDanePoczatkowe<T>(klucz, pobierz);
  const [dane, setDane] = useState<T | null>(poczatkowe ?? null);
  const [blad, setBlad] = useState("");
  const [ladowanie, setLadowanie] = useState(poczatkowe === undefined);
  const [brak, setBrak] = useState(false);
  const [licznik, setLicznik] = useState(0);
  const zPrerenderu = useRef<string | null>(poczatkowe === undefined ? null : klucz);

  useEffect(() => {
    if (zPrerenderu.current === klucz && licznik === 0) {
      zuzyj();
      return;
    }
    zPrerenderu.current = null;
    let aktualne = true;
    setLadowanie(true);
    setBlad("");
    setBrak(false);
    pobierz()
      .then((wynik) => {
        if (!aktualne) return;
        setDane(wynik);
        setLadowanie(false);
      })
      .catch((error: unknown) => {
        if (!aktualne) return;
        setDane(null);
        setBrak(error instanceof ApiError && error.status === 404);
        // Komunikat serwera nie trafia na stronę. Ten hak wczytuje **treść** portalu —
        // stronę główną, wpisy, dokumentację, wyszukiwanie — czyli miejsca, które czyta
        // każdy, kto wejdzie z wyszukiwarki. Odpowiedź serwera jest pisana do klienta
        // albo do administratora i potrafi powiedzieć odwiedzającemu „Wymagane logowanie.”
        // na stronie, na której nie ma czego logować. Zdanie jest więc jedno i nasze,
        // a szczegół idzie do konsoli. Komunikaty serwera zostają tam, gdzie są na miejscu:
        // przy formularzach (`komunikat()` w `portal/api.ts`), bo tam niosą treść walidacji.
        console.warn("Portal – nie udało się pobrać treści:", error);
        setBlad("Nie udało się pobrać treści. Odśwież stronę za chwilę albo napisz do nas.");
        setLadowanie(false);
      });
    return () => {
      aktualne = false;
    };
    // Zależność to klucz trasy – funkcja pobierająca jest tworzona przy każdym renderze.
  }, [klucz, licznik]); // eslint-disable-line react-hooks/exhaustive-deps

  const odswiez = useCallback(() => setLicznik((wartosc) => wartosc + 1), []);
  return { dane, blad, ladowanie, brak, odswiez };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
