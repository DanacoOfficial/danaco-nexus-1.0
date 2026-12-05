// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/offer.tsx
// Responsibility:   Implements offer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Oferta: zestawienie zastosowań produktu wraz z zakresem prac i adresatem.

import { OPIS_DANYCH_POZA_SERWEREM } from "../../data/description-data";
import { useCennikPubliczny } from "../../landing/prices";
import { najnizszaCenaMiesieczna, zdanieOCenachPlanow, zdanieOPlanieWiekszym } from "../../landing/converter";
import { PLAN_POLECANY } from "../../landing/plans-pricing";
import { kwota } from "../../payments/api";
import { okruszki, seoStrony, usePozycjonowanie } from "../seo";
import { OFERTA } from "../content";
import { ADRES_ZALOZENIA_KONTA, DOKUMENTY_PLATFORMY } from "../../account-home";
import { sciezka } from "../routes";
import { NaglowekStrony, OdsylaczPrzycisk, Sekcja } from "../ui";
import { BlokMedium, Karta, SiatkaKart, Wezwanie } from "../../website";
import { nagranieKampanii, okladkaKampanii, TEMAT_OFERTY } from "../okladki";
import { GlobeIcon, LockIcon, ShieldIcon } from "../../shell/icons";
import { CheckIcon } from "../../components/icons";

/** Ikony granic produktu – w kolejności `GRANICE`. */
const IKONY_GRANIC = [
  <GlobeIcon key="domena" size={18} />,
  <ShieldIcon key="siec" size={18} />,
  <LockIcon key="dane" size={18} />,
  <CheckIcon key="zgoda" size={18} />,
];

const OPIS =
  "Od skanu faktury, przez skrzynkę i kalendarz, po raport z przypisami i stronę gotową do pokazania klientom. Przy każdej pracy widzisz, co dokładnie dostajesz i dla kogo jest.";

/** Ograniczenia wypisane wprost — czytelnik ma je poznać przed założeniem konta, nie po nim. */
const GRANICE = [
  "Własnej domeny Nexus nie podpina. Opublikowana strona stoi pod adresem Nexusa, w postaci /s/nazwa-strony/.",
  "Nexus pracuje przez internet: okno otworzy się bez połączenia, ale zadania wykonuje serwer.",
  OPIS_DANYCH_POZA_SERWEREM,
  "Wysłanie wiadomości, usunięcie wydarzenia i publikację strony zatwierdzasz samodzielnie.",
];

export function Oferta() {
  // Kwoty z `GET /api/platnosci/cennik`, nie z tekstu strony: bez odpowiedzi serwera (i w pierwszym
  // rysunku, także przy prerenderze) zostaje zdanie bez kwot, prawdziwe niezależnie od cennika.
  const cennik = useCennikPubliczny();
  const najnizsza = najnizszaCenaMiesieczna(cennik);
  const ceny = zdanieOCenachPlanow(cennik) || "Aktualne kwoty wszystkich planów są w cenniku.";
  usePozycjonowanie({
    ...seoStrony("/portal/oferta"),
    sciezka: sciezka("oferta"),
    dane: okruszki([
      { nazwa: "Portal", sciezka: sciezka("glowna") },
      { nazwa: "Oferta", sciezka: sciezka("oferta") },
    ]),
  });

  const sciezkaStrony = [
    { nazwa: "Portal", sciezka: sciezka("glowna") },
    { nazwa: "Oferta", sciezka: sciezka("oferta") },
  ];

  return (
    <>
      <NaglowekStrony okruszki={sciezkaStrony} nad="Oferta" tytul="Osiem prac, które Nexus zdejmuje Ci z głowy" opis={OPIS} />
      <div className="mt-6">
        <SiatkaKart kolumny={2}>
          {OFERTA.map((pozycja) => {
            const temat = TEMAT_OFERTY[pozycja.nazwa] ?? "funkcje";
            return (
              <Karta
                key={pozycja.nazwa}
                naglowek="h2"
                nad={pozycja.dla}
                tytul={pozycja.nazwa}
                opis={pozycja.opis}
                okladka={
                  <BlokMedium
                    zrodla={nagranieKampanii(temat)}
                    plakat={okladkaKampanii(temat)}
                    opis={`Animacja: ${pozycja.nazwa}`}
                    ramka={false}
                  />
                }
              >
                <ul className="mt-2 flex flex-wrap gap-2" aria-label="Zakres">
                  {pozycja.zakres.map((element) => (
                    <li key={element} className="rounded-full border border-line px-3 py-1 text-xs text-muted">
                      {element}
                    </li>
                  ))}
                </ul>
              </Karta>
            );
          })}
        </SiatkaKart>
      </div>

      <Sekcja
        nad="Cennik"
        tytul={najnizsza ? `Od ${kwota(najnizsza, cennik?.waluta)} miesięcznie` : "Stała opłata miesięczna, bez niespodzianek"}
        opis={ceny}
      >
        <p className="max-w-3xl text-lg leading-relaxed text-muted">
          Plany różnią się asystentem, zakresem jego pracy i miejscem na pliki. Jedno konto Nexus Home obejmuje wszystkie
          aplikacje platformy, a asystent Nexus pracuje w planach, które mają go w zawartości.{" "}
          {zdanieOPlanieWiekszym(cennik, PLAN_POLECANY)}
        </p>
      </Sekcja>

      <Sekcja nad="Uczciwie" tytul="Granice produktu" opis="Cztery rzeczy, o których mówimy, zanim założysz konto.">
        <SiatkaKart kolumny={2}>
          {GRANICE.map((element, indeks) => (
            <Karta key={element} ikona={IKONY_GRANIC[indeks % IKONY_GRANIC.length]} opis={element} />
          ))}
        </SiatkaKart>
      </Sekcja>

      <Wezwanie tytul="Sprawdź na własnym zadaniu" opis="Przepisz jeden skan na swoim koncie – gotowy plik dostaniesz w tej samej rozmowie.">
        <OdsylaczPrzycisk adres={ADRES_ZALOZENIA_KONTA}>Załóż konto</OdsylaczPrzycisk>
        <OdsylaczPrzycisk adres={sciezka("cennik")} wariant="drugorzedny">
          Zobacz plany i ceny
        </OdsylaczPrzycisk>
        <OdsylaczPrzycisk adres={DOKUMENTY_PLATFORMY.kontakt} wariant="drugorzedny">
          Zapytaj o swoją sprawę
        </OdsylaczPrzycisk>
      </Wezwanie>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
