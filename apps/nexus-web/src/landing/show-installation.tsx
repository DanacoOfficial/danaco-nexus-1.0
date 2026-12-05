// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/show-installation.tsx
// Responsibility:   Implements show-installation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pokaz instalacji w sekcji „Instalacja”: scena w HTML i CSS, grana w pętli.
//
// Nagranie „moment-instalacja” z pakietu ruchu (1,5 s, sam lot ikony do doku) jest za krótkie,
// żeby cokolwiek opowiedzieć: zanim ktoś spojrzy, zostaje ostatnia klatka. Nagranie powstaje
// ze sceny HTML (`marka/motion/start/kod/instalacja.html`), więc pokaz jest tą samą sceną,
// tylko rozpisaną na cztery etapy
// i odgrywaną na żywo: kliknięcie „Pobierz Nexus”, okno potwierdzenia przeglądarki,
// ikona w doku, otwarte okno aplikacji. Jeden obieg trwa 6,4 s (`--pokaz-czas`).
//
// Ruch trwa dłużej niż pięć sekund, więc WCAG 2.2.2 wymaga sposobu wstrzymania — stąd
// przycisk w rogu sceny. Poza ekranem scena stoi sama. Przy ograniczonym ruchu nie gra
// wcale i pokazuje stan końcowy: okno aplikacji otwarte, ikona w doku.

import { useEffect, useState } from "react";
import { PauseIcon, PlayIcon } from "../components/icons";
import { ograniczonyRuch, useWidocznosc } from "../motion";
import "./show-installation.css";

/** Etapy pokazu — podpisy pod sceną, podświetlane razem z ruchem. */
const ETAPY = ["Kliknięcie „Pobierz Nexus”", "Potwierdzenie", "Ikona na pasku", "Własne okno"];

/** Znak aplikacji w skali sceny — rozmiar nadaje CSS w jednostkach kadru, nie w pikselach. */
function Znak() {
  return (
    <img
      src="/znak/symbol.svg"
      alt=""
      className="pokaz__znak"
      draggable={false}
    />
  );
}

export function PokazInstalacji() {
  const [statyczny, setStatyczny] = useState(false);
  const [wstrzymany, setWstrzymany] = useState(false);
  const [scena, widoczna] = useWidocznosc<HTMLElement>({ ciagla: true });

  useEffect(() => setStatyczny(ograniczonyRuch()), []);

  return (
    // Znaczniki stoją na całej figurze: wstrzymanie zatrzymuje też podświetlenie etapów w podpisie.
    <figure
      ref={scena}
      className="pokaz-instalacji"
      data-statyczny={statyczny ? "true" : "false"}
      data-gra={!statyczny && !wstrzymany && widoczna ? "true" : "false"}
    >
      <div className="pokaz__rama">
        <div className="pokaz" aria-hidden="true">
          <div className="pokaz__kadr">
            <div className="pokaz__pulpit" />

            {/* Przeglądarka ze stroną produktu. */}
            <div className="pokaz__przegladarka">
              <div className="pokaz__pasek">
                <span className="pokaz__kropki">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="pokaz__adres">
                  <span className="pokaz__klodka" />
                  app.danaco-nexus.pl
                </span>
              </div>
              <div className="pokaz__strona">
                <span className="pokaz__marka">
                  <Znak /> danaco <b>nexus</b>
                </span>
                <i className="pokaz__linia pokaz__linia--tytul" />
                <i className="pokaz__linia" style={{ width: "62%" }} />
                <i className="pokaz__linia" style={{ width: "48%" }} />
                <span className="pokaz__przycisk">Pobierz Nexus</span>
              </div>
            </div>

            {/* Okno potwierdzenia przeglądarki (Chrome i Edge). */}
            <div className="pokaz__monit">
              <b>Zainstalować aplikację?</b>
              <span className="pokaz__monit-aplikacja">
                <Znak />
                <span>
                  <span className="pokaz__monit-nazwa">Danaco Nexus</span>
                  <span className="pokaz__monit-adres">app.danaco-nexus.pl</span>
                </span>
              </span>
              <span className="pokaz__monit-przyciski">
                <span className="pokaz__monit-zainstaluj">Zainstaluj</span>
                <span className="pokaz__monit-anuluj">Anuluj</span>
              </span>
            </div>

            {/* Okno aplikacji – wyrasta z ikony w doku. */}
            <div className="pokaz__aplikacja">
              <div className="pokaz__aplikacja-pasek">
                <Znak /> Danaco Nexus
              </div>
              <div className="pokaz__aplikacja-tresc">
                <i style={{ width: "74%" }} />
                <i style={{ width: "58%" }} />
                <i
                  className="pokaz__aplikacja-odpowiedz"
                  style={{ width: "66%" }}
                />
              </div>
              <div className="pokaz__aplikacja-pole" />
            </div>

            {/* Dok: sąsiednie ikony rozsuwają się i robią miejsce nowej. */}
            <div className="pokaz__dok">
              <span className="pokaz__dok-tlo" />
              <span className="pokaz__dok-ikona pokaz__dok-ikona--l" />
              <span className="pokaz__dok-ikona pokaz__dok-ikona--l" />
              <span className="pokaz__dok-miejsce" />
              <span className="pokaz__dok-ikona pokaz__dok-ikona--p" />
              <span className="pokaz__dok-ikona pokaz__dok-ikona--p" />
            </div>
            <span className="pokaz__kafel">
              <span className="pokaz__kafel-ugniot">
                <Znak />
              </span>
            </span>
            <span className="pokaz__kropka" />

            <svg
              className="pokaz__kursor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M5 3l14 8.2-6.3 1.4 3.6 6.9-2.6 1.4-3.6-7L5 18.4z" />
            </svg>
          </div>
        </div>

        {!statyczny && (
          <button
            type="button"
            onClick={() => setWstrzymany((stan) => !stan)}
            aria-label={
              wstrzymany
                ? "Wznów pokaz instalacji"
                : "Wstrzymaj pokaz instalacji"
            }
            className="pokaz__sterowanie"
          >
            {wstrzymany ? <PlayIcon size={14} /> : <PauseIcon size={14} />}
            <span className="pokaz__sterowanie-napis">
              {wstrzymany ? "Wznów pokaz" : "Wstrzymaj pokaz"}
            </span>
          </button>
        )}
      </div>

      <figcaption className="pokaz__etapy">
        <ol>
          {ETAPY.map((etap, indeks) => (
            <li
              key={etap}
              className="pokaz__etap"
              style={{ "--etap": indeks } as React.CSSProperties}
            >
              <span className="pokaz__etap-numer">{indeks + 1}</span>
              {etap}
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
