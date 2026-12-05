// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/studio-preview/preview-studio.tsx
// Responsibility:   Implements preview-studio.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd ekranu piaskownicy studia projektowego: obraz na żywo (noVNC) tylko do oglądania.
//
// Lista piaskownic konta pochodzi z API (channel-studio.ts) i odświeża się co kilka sekund; każda ma kartę,
// a wybrana pokazuje ekran sesji przez WebSocket tej samej witryny. Klient noVNC działa w trybie „tylko
// podgląd”: sterowanie ekranem należy do asystenta. Zakończona piaskownica znika z listy, a ekran
// pokazuje wtedy komunikat. Style: studio-preview.css (przedrostek klas `studio-podglad-`).

import RFB from "@novnc/novnc";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../../ui/button";
import {
  type PiaskownicaStudia,
  adresStrumienia,
  kluczPiaskownicy,
  pobierzHaslo,
  pobierzPiaskownice,
} from "./channel-studio";
import "./studio-preview.css";

/** Co ile odświeżana jest lista piaskownic, gdy karta przeglądarki jest widoczna. */
export const ODSWIEZANIE_LISTY_MS = 4000;

type StanEkranu = "laczenie" | "polaczono" | "rozlaczono" | "blad";

const OPIS_STANU: Record<StanEkranu, string> = {
  laczenie: "Łączenie z ekranem piaskownicy…",
  polaczono: "Ekran piaskownicy na żywo",
  rozlaczono: "Połączenie z ekranem zostało zakończone.",
  blad: "Nie udało się połączyć z ekranem piaskownicy.",
};

function Ekran({ piaskownica }: { piaskownica: PiaskownicaStudia }) {
  const kontener = useRef<HTMLDivElement>(null);
  const [stan, setStan] = useState<StanEkranu>("laczenie");
  const [proba, setProba] = useState(0);
  const { rozmowa, rodzaj } = piaskownica;

  useEffect(() => {
    const cel = kontener.current;
    if (!cel) return;
    let zakonczone = false;
    let rfb: RFB | null = null;
    setStan("laczenie");
    pobierzHaslo({ rozmowa, rodzaj })
      .then((haslo) => {
        if (zakonczone) return;
        rfb = new RFB(cel, adresStrumienia({ rozmowa, rodzaj }), {
          credentials: { password: haslo },
          wsProtocols: ["binary"],
          shared: true,
        });
        rfb.viewOnly = true;
        rfb.scaleViewport = true;
        rfb.clipViewport = false;
        rfb.addEventListener("connect", () => setStan("polaczono"));
        rfb.addEventListener("disconnect", () => {
          if (!zakonczone) setStan((biezacy) => (biezacy === "polaczono" ? "rozlaczono" : "blad"));
        });
        rfb.addEventListener("securityfailure", () => setStan("blad"));
      })
      .catch(() => {
        if (!zakonczone) setStan("blad");
      });
    return () => {
      zakonczone = true;
      rfb?.disconnect();
      cel.replaceChildren();
    };
  }, [rozmowa, rodzaj, proba]);

  const polacz = useCallback(() => setProba((n) => n + 1), []);

  return (
    <div className="studio-podglad-ekran-ramka">
      <div ref={kontener} className="studio-podglad-ekran" data-stan={stan} role="img" aria-label={OPIS_STANU[stan]} />
      <div className="studio-podglad-stan" role="status" data-stan={stan}>
        <span>{OPIS_STANU[stan]}</span>
        {(stan === "rozlaczono" || stan === "blad") && (
          <Button variant="secondary" size="sm" onClick={polacz}>
            Połącz ponownie
          </Button>
        )}
      </div>
    </div>
  );
}

export interface PodgladStudiaProps {
  /** Odstęp odświeżania listy piaskownic; testy podają krótszy. */
  odswiezanieMs?: number;
}

export function PodgladStudia({ odswiezanieMs = ODSWIEZANIE_LISTY_MS }: PodgladStudiaProps) {
  const [piaskownice, setPiaskownice] = useState<PiaskownicaStudia[] | null>(null);
  const [niedostepne, setNiedostepne] = useState(false);
  const [wybrana, setWybrana] = useState<string | null>(null);

  useEffect(() => {
    let zakonczone = false;
    const odswiez = () => {
      if (document.hidden) return;
      pobierzPiaskownice()
        .then((lista) => {
          if (zakonczone) return;
          setPiaskownice(lista);
          setNiedostepne(false);
        })
        .catch(() => {
          if (!zakonczone) setNiedostepne(true);
        });
    };
    odswiez();
    const zegar = window.setInterval(odswiez, odswiezanieMs);
    document.addEventListener("visibilitychange", odswiez);
    return () => {
      zakonczone = true;
      window.clearInterval(zegar);
      document.removeEventListener("visibilitychange", odswiez);
    };
  }, [odswiezanieMs]);

  const lista = piaskownice ?? [];
  const aktywna = lista.find((p) => kluczPiaskownicy(p) === wybrana) ?? lista[0] ?? null;

  if (piaskownice === null) {
    return (
      <p className="studio-podglad-komunikat" role="status">
        {niedostepne ? "Studio projektowe jest chwilowo niedostępne." : "Wczytywanie piaskownic studia…"}
      </p>
    );
  }
  if (!aktywna) {
    return (
      <div className="studio-podglad-komunikat" role="status">
        <p>{niedostepne ? "Studio projektowe jest chwilowo niedostępne." : "Nie masz teraz otwartej piaskownicy studia."}</p>
        <p className="studio-podglad-podpowiedz">
          Piaskownica pojawi się tutaj, gdy asystent zacznie pracę nad znakiem, makietą, modelem 3D, animacją albo filmem.
        </p>
      </div>
    );
  }
  return (
    <section className="studio-preview" aria-label="Podgląd studia projektowego">
      {lista.length > 1 && (
        <div className="studio-podglad-karty" role="group" aria-label="Piaskownice studia">
          {lista.map((p) => (
            <button
              key={kluczPiaskownicy(p)}
              type="button"
              className="studio-podglad-karta"
              aria-pressed={kluczPiaskownicy(p) === kluczPiaskownicy(aktywna)}
              onClick={() => setWybrana(kluczPiaskownicy(p))}
            >
              {p.profil}
            </button>
          ))}
        </div>
      )}
      <p className="studio-podglad-naglowek">
        <span className="studio-podglad-profil">{aktywna.profil}</span>
        <span className="studio-podglad-rodzaj">{aktywna.opis}</span>
      </p>
      <Ekran key={kluczPiaskownicy(aktywna)} piaskownica={aktywna} />
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
