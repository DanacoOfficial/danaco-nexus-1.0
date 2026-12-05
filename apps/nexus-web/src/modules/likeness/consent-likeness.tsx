// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/likeness/consent-likeness.tsx
// Responsibility:   Implements consent-likeness.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zgoda na przetwarzanie wizerunku (art. 9 ust. 2 lit. a RODO): okno zgody i stan zgody konta.
//
// Programy do twarzy przetwarzają dane biometryczne, więc agent uruchamia je dopiero po wyraźnej zgodzie
// zapisanej w rejestrze zgód (kto, kiedy, wersja treści). Okno pokazuje się przy pierwszej odmowie agenta
// (krok zakończony komunikatem zaczynającym się od ZNACZNIK_ODMOWY), a wycofanie jest w Ustawieniach.
// Okno korzysta z istniejącego okna dialogowego modułów (`Modal`), bez własnej warstwy nakładki.

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../api";
import { Button } from "../../ui";
import { Modal } from "../_office/ui";

/** Początek komunikatu odmowy agenta (`nexus.wizerunek.ZNACZNIK_ODMOWY`). */
export const ZNACZNIK_ODMOWY = "Brak zgody na przetwarzanie wizerunku";

export interface StanZgody {
  tytul: string;
  tresc: string;
  wersja: string;
  udzielona: boolean;
  udzielona_at: string | null;
  wycofana_at: string | null;
  usuniete_pliki?: number;
}

/** Czy podsumowanie kroku narzędzia to odmowa z powodu braku zgody na wizerunek. */
export function jestOdmowaWizerunku(podsumowanie: string | undefined): boolean {
  return Boolean(podsumowanie?.startsWith(ZNACZNIK_ODMOWY));
}

/** Stan zgody konta i działania na niej (udzielenie, wycofanie). */
export function useZgodaWizerunku() {
  const [stan, setStan] = useState<StanZgody | null>(null);
  const [blad, setBlad] = useState("");
  const [zajety, setZajety] = useState(false);

  const wczytaj = useCallback(() => {
    apiRequest<StanZgody>("GET", "/api/likeness")
      .then((dane) => {
        setStan(dane);
        setBlad("");
      })
      .catch((powod) => setBlad(powod instanceof Error ? powod.message : "Nie udało się wczytać zgody."));
  }, []);

  useEffect(wczytaj, [wczytaj]);

  const wykonaj = useCallback(async (metoda: "POST" | "DELETE", dane?: unknown) => {
    setZajety(true);
    setBlad("");
    try {
      const wynik = await apiRequest<StanZgody>(metoda, "/api/likeness/consent", dane);
      setStan(wynik);
      return wynik;
    } catch (powod) {
      setBlad(powod instanceof Error ? powod.message : "Nie udało się zapisać zmiany.");
      return null;
    } finally {
      setZajety(false);
    }
  }, []);

  const udziel = useCallback(
    () => (stan ? wykonaj("POST", { wersja: stan.wersja }) : Promise.resolve(null)),
    [stan, wykonaj],
  );
  const wycofaj = useCallback(() => wykonaj("DELETE"), [wykonaj]);

  return { stan, blad, zajety, udziel, wycofaj, wczytaj };
}

/** Okno zgody pokazywane przed pierwszym użyciem programów do twarzy. */
export function OknoZgodyWizerunku({ onClose }: { onClose: () => void }) {
  const { stan, blad, zajety, udziel } = useZgodaWizerunku();

  const zgadzam = async () => {
    const wynik = await udziel();
    if (wynik?.udzielona) onClose();
  };

  return (
    <Modal
      title={stan?.tytul ?? "Zgoda na przetwarzanie wizerunku"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Nie teraz
          </Button>
          <Button data-autofocus onClick={() => void zgadzam()} disabled={!stan || zajety}>
            Wyrażam zgodę
          </Button>
        </>
      }
    >
      <p className="text-sm text-fg">{stan?.tresc ?? "Wczytywanie…"}</p>
      <p className="mt-3 text-xs text-muted">
        Po wyrażeniu zgody poproś asystenta o to samo zadanie jeszcze raz. Zgodę wycofasz w Ustawieniach.
      </p>
      {blad && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {blad}
        </p>
      )}
    </Modal>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
