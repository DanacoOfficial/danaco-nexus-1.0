// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/pricing.tsx
// Responsibility:   Implements pricing.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Cennik portalu: plany i kwoty netto prosto z cennika Nexus Home oraz najczęstsze
// pytania jako dane strukturalne FAQPage.

import { useEffect, useState } from "react";
import { ApiError } from "../../api";
import {
  cenaPlanu,
  kwota,
  opisNetto,
  opisPrzestrzeni,
  opisZakresuPracy,
  oszczednoscRoczna,
  planyWKolejnosci,
  platnosciApi,
  wyliczenieKwot,
  znanyLimitMb,
  type CennikPubliczny,
  type PlanInfo,
} from "../../payments/api";
import { CheckIcon, SparkIcon } from "../../components/icons";
import { KLUCZ_CENNIKA, ODESLANIE_DO_CENNIKA, zdanieOCenach } from "../../landing/prices";
import { useDanePoczatkowe } from "../../prerender/context";
import { PLAN_POLECANY, PrzelicznikZakresu } from "../../landing/plans-pricing";
import { ADRES_PLANOW, DOKUMENTY_PLATFORMY } from "../../account-home";
import { dolaczOferteAplikacji, okruszki, seoStrony, usePozycjonowanie } from "../seo";
import { PYTANIA, PYTANIE_O_CENE_PORTALU } from "../content";
import { sciezka } from "../routes";
import { Karta as KartaPortalu, Komunikat, Ladowanie, NaglowekStrony, OdsylaczPrzycisk, Sekcja, Znacznik } from "../ui";
import { Akordeon, Karta, SiatkaKart } from "../../website";

const OPIS =
  "Plany platformy Nexus z cennika Nexus Home. Przy każdym widać, co obejmuje i ile kosztuje netto.";
const BLAD = "Cennik nie wczytał się z serwera. Odśwież stronę za chwilę albo napisz do nas.";

/** Pytania cennika z odpowiedzią o cenie uzupełnioną kwotami z serwera — ta sama funkcja co na
 * stronie produktu, więc kwota w pytaniach nie rozjedzie się z kwotą na kartach planów. */
export function pytaniaZCenami(cennik: CennikPubliczny | null): typeof PYTANIA {
  const ceny = zdanieOCenach(cennik);
  if (!ceny) return PYTANIA;
  return PYTANIA.map((pozycja) =>
    pozycja.pytanie === PYTANIE_O_CENE_PORTALU
      ? { ...pozycja, odpowiedz: pozycja.odpowiedz.replace(ODESLANIE_DO_CENNIKA, ceny) }
      : pozycja,
  );
}

function pytaniaSchema(pytania: typeof PYTANIA): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: pytania.map((pozycja) => ({
      "@type": "Question",
      name: pozycja.pytanie,
      acceptedAnswer: { "@type": "Answer", text: pozycja.odpowiedz },
    })),
  };
}

/** Kwota netto planu z podziałem na okres; plan bez ceny czeka na start sprzedaży. */
function Cena({ plan, waluta }: { plan: PlanInfo; waluta: string }) {
  const miesiac = cenaPlanu(plan, "miesiac") ?? 0;
  if (plan.bezplatny) {
    return (
      <p>
        <span className="font-heading text-2xl font-semibold text-fg">{kwota(0, waluta)}</span>{" "}
        <span className="text-sm text-subtle">plan bezpłatny</span>
      </p>
    );
  }
  if (miesiac <= 0) {
    return (
      <p>
        <span className="font-heading text-2xl font-semibold text-fg">Cena przy starcie</span>{" "}
        <span className="text-sm text-subtle">podamy przed startem sprzedaży</span>
      </p>
    );
  }
  const rok = cenaPlanu(plan, "rok") ?? 0;
  const oszczednosc = oszczednoscRoczna(plan);
  return (
    <div>
      <p>
        <span className="font-heading text-2xl font-semibold text-fg">{kwota(miesiac, waluta)}</span>{" "}
        <span className="text-sm text-subtle">miesięcznie netto</span>
      </p>
      <p className="mt-1 text-xs text-subtle">{opisNetto(plan)}</p>
      {rok > 0 && (
        <p className="mt-1 text-sm text-muted">
          Rocznie {kwota(rok, waluta)} netto
          {oszczednosc > 0 ? ` – taniej o ${oszczednosc}%` : ""}
        </p>
      )}
    </div>
  );
}

/** „Plik do 2 GB, w granicach miejsca na pliki w planie.” — jak mówi człowiek, nie „2048 MB”. */
export function limitPliku(plan: PlanInfo): string {
  if (!znanyLimitMb(plan.limity?.plik_mb)) return "";
  return `Plik do ${opisPrzestrzeni(plan.limity.plik_mb)}, w granicach miejsca na pliki w planie.`;
}

/** Wezwanie do wyboru planu w panelu konta Nexus Home (bez konta Home — najpierw zakładanie konta). */
function Przejscie({ dostepny, plan }: { dostepny: boolean; plan: PlanInfo }) {
  if (dostepny) {
    return (
      <OdsylaczPrzycisk adres={ADRES_PLANOW} wariant="glowny" className="w-full">
        {plan.bezplatny ? "Załóż konto" : `Wybierz plan ${plan.nazwa}`}
      </OdsylaczPrzycisk>
    );
  }
  return (
    <OdsylaczPrzycisk adres={DOKUMENTY_PLATFORMY.kontakt} wariant="drugorzedny" className="w-full">
      Powiadom mnie
    </OdsylaczPrzycisk>
  );
}

export function Cennik() {
  // Cennik z prerenderu jest od razu w pierwszym rysunku; przeglądarka odświeża go po hydratacji.
  const { dane: poczatkowy, zuzyj } = useDanePoczatkowe(KLUCZ_CENNIKA, () => platnosciApi.cennikPubliczny());
  const [cennik, setCennik] = useState<CennikPubliczny | null>(poczatkowy ?? null);
  const [blad, setBlad] = useState("");
  const pytania = pytaniaZCenami(cennik);

  usePozycjonowanie({
    ...seoStrony("/portal/cennik"),
    sciezka: sciezka("cennik"),
    dane: [
      pytaniaSchema(pytania),
      okruszki([
        { nazwa: "Portal", sciezka: sciezka("glowna") },
        { nazwa: "Cennik", sciezka: sciezka("cennik") },
      ]),
    ],
  });

  // Oferta aplikacji w danych strukturalnych z cennika serwera (kwoty nie stoją w index.html).
  useEffect(() => {
    if (cennik) dolaczOferteAplikacji(cennik);
  }, [cennik]);

  useEffect(() => {
    zuzyj();
    let aktualne = true;
    const wczytaj = async () => {
      try {
        const dane = await platnosciApi.cennikPubliczny();
        if (aktualne) setCennik(dane);
      } catch (awaria) {
        // Komunikat serwera **nie** trafia na stronę publiczną. Cennik czyta każdy, kto
        // wejdzie z wyszukiwarki, a treść błędu jest pisana do zalogowanego klienta albo
        // do administratora: przy 401 odwiedzający zobaczyłby „Wymagane logowanie.” na
        // stronie, na której nie ma czego logować. Zdanie jest więc jedno i nasze,
        // a szczegół idzie do konsoli — dla nas, nie dla niego.
        if (awaria instanceof ApiError) console.warn("Cennik publiczny:", awaria.message);
        if (aktualne) setBlad(BLAD);
      }
    };
    void wczytaj();
    return () => {
      aktualne = false;
    };
  }, []);

  return (
    <>
      <NaglowekStrony
        okruszki={[
          { nazwa: "Portal", sciezka: sciezka("glowna") },
          { nazwa: "Cennik", sciezka: sciezka("cennik") },
        ]}
        nad="Cennik"
        tytul="Stała cena bez niespodzianek"
        opis={OPIS}
      />

      {blad && (
        <div className="mt-8">
          <Komunikat tekst={blad} rodzaj="blad" />
        </div>
      )}
      {!cennik && !blad && (
        <div className="mt-8">
          <Ladowanie wierszy={4} etykieta="Wczytywanie cennika" />
        </div>
      )}

      {cennik && !cennik.sprzedaz_aktywna && (
        <KartaPortalu className="mt-8">
          <h2 className="font-heading text-lg font-semibold text-fg">
            Sprzedaż jeszcze nie ruszyła
          </h2>
          <p className="mt-2 text-sm text-muted">
            Planów płatnych nie da się jeszcze kupić. Zostaw nam wiadomość, a napiszemy w dniu startu
            sprzedaży. Konto Nexus Home możesz założyć już teraz.
          </p>
        </KartaPortalu>
      )}

      {cennik && (
        <ul className="mt-8 grid gap-6 lg:grid-cols-3">
          {planyWKolejnosci(cennik).map((plan) => {
            const dostepny = plan.bezplatny || plan.do_kupienia.miesiac || plan.do_kupienia.rok;
            const doladowania = wyliczenieKwot(cennik.doladowania_gr ?? [], cennik.waluta);
            // Plan polecany wyróżniony jak na stronie produktu — trzy równe bloki niczego nie podpowiadają.
            const polecany = plan.kod === PLAN_POLECANY;
            return (
              <li key={plan.kod}>
                <KartaPortalu
                  className={`flex h-full flex-col gap-4 ${
                    polecany ? "border-accent/60 shadow-(--shadow-glow-ai) ring-1 ring-accent/30" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-heading text-xl font-semibold text-fg">
                      {plan.nazwa}
                      {polecany && (
                        // Ten sam znacznik co na stronie produktu: odblask i iskra (`landing/sections-bottom.css`).
                        <span className="plan-znacznik-polecany relative inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white">
                          <span className="plan-znacznik-iskra inline-flex" aria-hidden="true">
                            <SparkIcon size={12} />
                          </span>
                          Polecany
                        </span>
                      )}
                    </h2>
                    {/* Znacznik jest tylko ostrzeżeniem („Wkrótce”): „Dostępny” przy każdym planie
                        nie niósł informacji. */}
                    {!dostepny && <Znacznik tekst="Wkrótce" ton="cichy" />}
                  </div>
                  <Cena plan={plan} waluta={cennik.waluta} />
                  <p className="text-sm text-muted">{plan.opis}</p>
                  <ul className="flex flex-col gap-1.5 text-sm text-muted">
                    {plan.zawartosc.map((element) => (
                      <li key={element} className="flex gap-2">
                        <CheckIcon size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                        {element}
                      </li>
                    ))}
                  </ul>
                  {/* Bez liczby kredytów – patrz `opisZakresuPracy` w module płatności. */}
                  <p className="text-sm text-muted">
                    {opisZakresuPracy(plan)}
                    {znanyLimitMb(plan.przestrzen_mb) ? ` · ${opisPrzestrzeni(plan.przestrzen_mb)} na pliki` : ""}
                  </p>
                  {/* Bez słowa „kredyt”: jednostka rozliczeniowa jest nasza, nie
                    użytkownika. Klient ma wiedzieć, ile pracy mieści się w planie i jak
                    duży plik wgra, a nie przeliczać zdania na sztuki. */}
                  <p className="text-xs text-subtle">
                    Gdy zakres planu się wyczerpie, dostęp przedłużasz w aplikacji jedną płatnością
                    {doladowania ? `: ${doladowania}` : ""}. {limitPliku(plan)}
                  </p>
                  <div className="mt-auto space-y-2 pt-2">
                    <Przejscie dostepny={dostepny} plan={plan} />
                  </div>
                </KartaPortalu>
              </li>
            );
          })}
        </ul>
      )}

      <PrzelicznikZakresu cennik={cennik} className="mt-14" />

      <Sekcja nad="Wybór planu" tytul="Kiedy wyższy plan ma sens" identyfikator="plan-selection">
        <SiatkaKart kolumny={2}>
          <Karta
            tytul="Gdy potrzebujesz asystenta"
            opis="Aplikacje platformy i miejsce na pliki działają już w planach bez asystenta. Rozmowy i zlecenia dla Nexusa – od dokumentu po stronę internetową – otwiera plan, który ma asystenta w zawartości. Karty powyżej mówią, które to plany."
          />
          <Karta
            tytul="Gdy pracujesz z Nexusem codziennie"
            opis="Wyższe plany z asystentem mają wielokrotność zakresu pracy i więcej miejsca na pliki. Krotność, miejsce i cenę każdego planu podaje cennik Nexus Home na kartach powyżej, a przelicznik pokazuje, ile więcej pracy daje każdy z nich."
          />
        </SiatkaKart>
      </Sekcja>

      <Sekcja nad="Pytania" tytul="Najczęstsze pytania" identyfikator="pytania">
        <Akordeon pytania={pytania} nazwa="pytania-cennika" />
      </Sekcja>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
