// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/portal/pages/home.tsx
// Responsibility:   Implements home.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Strona główna portalu: czym jest Nexus, dla kogo, co zdejmuje z głowy i gdzie szukać szczegółów.
// Ten sam wzorzec co strona produktu: nagłówek sekcji, blok medium, siatka kart z okładkami.

import { ADRES_ZALOZENIA_KONTA, DOKUMENTY_PLATFORMY } from "../../account-home";
import { portalApi } from "../api";
import { LICZBA_DZIEDZIN_PROGRAMOW, LICZBA_PROGRAMOW } from "../../data/tools";
import { OPIS_DANYCH_POZA_SERWEREM } from "../../data/description-data";
import { ScenaHero } from "../../landing/scene-hero";
import { PrzyciskInstalacji } from "../../landing/install-section";
import { BlokMedium, Karta, SiatkaKart, Wezwanie } from "../../website";
import { useZasob } from "../data";
import { nagranieKampanii, okladkaKampanii, petlaStanu, TEMAT_OFERTY } from "../okladki";
import { seoStrony, usePozycjonowanie, witryna } from "../seo";
import { FUNKCJONALNOSCI, OFERTA } from "../content";
import { sciezka } from "../routes";
import { Ladowanie, NaglowekStrony, Odsylacz, OdsylaczPrzycisk, Sekcja } from "../ui";
import { KartaWpisu } from "./list-entries";
import type { IdStanu } from "../../motion";
import { ponadProgramow, wDziedzinach, zWielkiej } from "../../data/inflection";

/** Hasło strony głównej portalu: uniwersalne, bez wyliczania funkcji. */
export const HASLO_PORTALU = "Jedna aplikacja. Nieskończone możliwości";

/** Zdanie pod hasłem. Tytuł i opis dla wyszukiwarki prowadzi `data/pages-seo.json`. */
const LEAD =
  "Osobisty asystent AI dla domu, firmy i rodziny. Mówisz, co ma powstać, a odbierasz gotowy plik – dokumenty, poczta, kalendarz i Twoje pliki w jednym oknie.";

/** Sytuacje, w których czytelnik ma się rozpoznać – z pętlą stanu aplikacji nad każdą. */
const ODBIORCY: { nazwa: string; opis: string; petla: IdStanu }[] = [
  {
    nazwa: "Gdy brakuje specjalisty",
    opis: "Logo, ulotka i strona firmowa powstają w rozmowie. Nie uczysz się programu graficznego i nie zamawiasz projektu na zewnątrz.",
    petla: "wycieczka",
  },
  {
    nazwa: "Gdy papiery rosną w stos",
    opis: "Trzysta faktur w skanach wraca jako tabela z kwotami i przeszukiwalny PDF. Nic nie przepisujesz ręcznie.",
    petla: "ocr",
  },
  {
    nazwa: "Gdy liczy się każda minuta",
    opis: "Nagranie spotkania wraca jako notatka ze znacznikami czasu, a pismo w obcym języku – w Twoim, z tym samym układem.",
    petla: "transkrypcja",
  },
];

/** Odpowiedź na drugą obawę czytelnika: gdzie leżą jego pliki i co wychodzi poza serwer. */
const PRZECHOWYWANIE = [
  {
    nazwa: "Jedno konto, wszystko na miejscu",
    opis: "Pliki, rozmowy, pocztę i kalendarz widzisz tylko Ty. Chmura osobista pod adresem cloud.danaco-nexus.pl otwiera się tym samym logowaniem.",
  },
  {
    nazwa: "Co wychodzi poza serwer",
    opis: OPIS_DANYCH_POZA_SERWEREM,
  },
  {
    nazwa: "Twoja zgoda przed każdym krokiem na zewnątrz",
    opis: "Wysłanie wiadomości, usunięcie wydarzenia i publikację strony zatwierdzasz samodzielnie. Funkcje sięgające cudzych danych są domyślnie wyłączone.",
  },
];

/** Mapa portalu: każda pozycja mówi, na jakie pytanie odpowiada podstrona. */
const PODSTRONY: { adres: string; nazwa: string; opis: string }[] = [
  { adres: sciezka("oferta"), nazwa: "Oferta", opis: "Osiem prac, które Nexus bierze na siebie od początku do końca." },
  { adres: sciezka("funkcje"), nazwa: "Funkcje", opis: "Wszystko, co masz pod ręką zaraz po zalogowaniu." },
  { adres: sciezka("zastosowania"), nazwa: "Zastosowania", opis: "Osiem sytuacji z życia i pracy – od polecenia do gotowego pliku." },
  {
    adres: sciezka("narzedzia"),
    nazwa: "Narzędzia",
    opis: `${zWielkiej(ponadProgramow(LICZBA_PROGRAMOW))} ${wDziedzinach(LICZBA_DZIEDZIN_PROGRAMOW)}, po które Nexus sięga za Ciebie.`,
  },
  { adres: sciezka("cennik"), nazwa: "Cennik", opis: "Plany platformy Nexus – i podpowiedź, kiedy opłaca się wyższy." },
  { adres: sciezka("wiedza"), nazwa: "Centrum wiedzy", opis: "Poradniki krok po kroku i odpowiedzi na częste pytania." },
  { adres: sciezka("blog"), nazwa: "Blog", opis: "Nowości w produkcie i praca z Nexusem na co dzień." },
  { adres: sciezka("dokumentacja"), nazwa: "Dokumentacja", opis: "Pierwsze uruchomienie i opis każdego ekranu." },
  { adres: DOKUMENTY_PLATFORMY.kontakt, nazwa: "Kontakt", opis: "Masz własną sprawę? Napisz – dobierzemy plan." },
];

export function Glowna() {
  const wpisy = useZasob(() => portalApi.lista({ typ: "blog", na_stronie: 3 }), "glowna-blog");
  usePozycjonowanie({ ...seoStrony("/portal"), sciezka: sciezka("glowna"), dane: witryna() });

  return (
    <>
      <NaglowekStrony nad="Danaco Nexus" tytul={HASLO_PORTALU} opis={LEAD}>
        <div className="flex flex-wrap gap-3">
          <OdsylaczPrzycisk adres={ADRES_ZALOZENIA_KONTA}>Załóż konto</OdsylaczPrzycisk>
          <OdsylaczPrzycisk adres={sciezka("oferta")} wariant="drugorzedny">
            Poznaj ofertę
          </OdsylaczPrzycisk>
          <PrzyciskInstalacji rozmiar="maly" adres="/#instalacja" />
        </div>
      </NaglowekStrony>

      <div className="mt-10 md:mt-14">
        <ScenaHero />
      </div>

      <Sekcja
        nad="Dla kogo"
        tytul="Dla kogo jest Nexus"
        opis="Dla domu, jednoosobowej firmy i małego biura – wszędzie tam, gdzie jest konkretna robota, a brakuje na nią programu albo czasu."
      >
        <SiatkaKart kolumny={3}>
          {ODBIORCY.map((pozycja) => (
            <Karta
              key={pozycja.nazwa}
              tytul={pozycja.nazwa}
              opis={pozycja.opis}
              okladka={<BlokMedium zrodla={petlaStanu(pozycja.petla)} opis={`Nagranie: ${pozycja.nazwa}`} ramka={false} />}
            />
          ))}
        </SiatkaKart>
      </Sekcja>

      <Sekcja
        nad="Oferta"
        tytul="Co Nexus zdejmuje Ci z głowy"
        opis="Osiem prac, które oddajesz w całości – od skanu faktury po raport z przypisami do źródeł."
      >
        <SiatkaKart kolumny={2}>
          {OFERTA.map((pozycja) => (
            <Karta
              key={pozycja.nazwa}
              nad={pozycja.dla}
              tytul={pozycja.nazwa}
              opis={pozycja.opis}
              okladka={
                <BlokMedium
                  zrodla={nagranieKampanii(TEMAT_OFERTY[pozycja.nazwa] ?? "funkcje")}
                  plakat={okladkaKampanii(TEMAT_OFERTY[pozycja.nazwa] ?? "funkcje")}
                  opis={`Animacja: ${pozycja.nazwa}`}
                  ramka={false}
                />
              }
            />
          ))}
        </SiatkaKart>
        <p className="mt-8">
          <OdsylaczPrzycisk adres={sciezka("oferta")} wariant="drugorzedny">
            Zobacz ofertę w szczegółach
          </OdsylaczPrzycisk>
        </p>
      </Sekcja>

      <Sekcja nad="Funkcje" tytul="Co dostajesz od pierwszego dnia" opis="Sześć funkcji, po które sięgasz codziennie. Resztę znajdziesz w pełnym wykazie.">
        <SiatkaKart kolumny={3}>
          {FUNKCJONALNOSCI.slice(0, 6).map((funkcja) => (
            <Karta key={funkcja.nazwa} nad={funkcja.grupa} tytul={funkcja.nazwa} opis={funkcja.opis} />
          ))}
        </SiatkaKart>
        <p className="mt-8">
          <Odsylacz adres={sciezka("funkcje")} className="odsylacz-w-tekscie">
            Zobacz wszystkie funkcje
          </Odsylacz>
        </p>
      </Sekcja>

      <Sekcja
        nad="Prywatność"
        tytul="Gdzie zostają Twoje pliki"
        opis="Serwer stoi w Unii Europejskiej. Na urządzeniu zostaje tylko okno aplikacji, więc dokumenty nie rozchodzą się po dyskach."
      >
        <BlokMedium
          zrodla={nagranieKampanii("marka")}
          plakat={okladkaKampanii("marka")}
          opis="Animacja: Twoje rozmowy i pliki pod jednym dachem konta"
        />
        <div className="mt-8">
          <SiatkaKart kolumny={3}>
            {PRZECHOWYWANIE.map((pozycja) => (
              <Karta key={pozycja.nazwa} tytul={pozycja.nazwa} opis={pozycja.opis} />
            ))}
          </SiatkaKart>
        </div>
      </Sekcja>

      <Sekcja nad="Portal" tytul="Znajdź odpowiedź na swoje pytanie" opis="Każda strona odpowiada na inne pytanie. Zacznij od tej, która pasuje do Twojej sprawy.">
        <SiatkaKart kolumny={3}>
          {PODSTRONY.map((pozycja) => (
            <Karta
              key={pozycja.adres}
              tytul={
                <Odsylacz adres={pozycja.adres} className="after:absolute after:inset-0 hover:text-accent">
                  {pozycja.nazwa}
                </Odsylacz>
              }
              opis={pozycja.opis}
            />
          ))}
        </SiatkaKart>
      </Sekcja>

      <Sekcja nad="Blog" tytul="Nowości z bloga" opis="Zmiany w produkcie i praktyka pracy z Nexusem.">
        <div>
          {wpisy.ladowanie && <Ladowanie wierszy={2} etykieta="Wczytywanie wpisów" />}
          {!wpisy.ladowanie && (wpisy.dane?.items.length ?? 0) === 0 && (
            <p className="text-muted">
              Pierwsze wpisy już powstają. Do tego czasu zajrzyj do dokumentacji – prowadzi przez uruchomienie krok po kroku.
            </p>
          )}
          {(wpisy.dane?.items.length ?? 0) > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(wpisy.dane?.items ?? []).map((pozycja) => (
                <KartaWpisu key={pozycja.id} pozycja={pozycja} adres={sciezka("blog", pozycja.slug)} />
              ))}
            </ul>
          )}
        </div>
      </Sekcja>

      <Wezwanie
        tytul="Zacznij od jednego zadania"
        opis={
          "Przepisz jeden skan – gotowy plik dostaniesz w tej samej rozmowie, bez instalacji. Wystarczy konto Nexus Home i plan z asystentem."
        }
      >
        <OdsylaczPrzycisk adres={ADRES_ZALOZENIA_KONTA}>Załóż konto</OdsylaczPrzycisk>
        <OdsylaczPrzycisk adres={sciezka("cennik")} wariant="drugorzedny">
          Sprawdź plany
        </OdsylaczPrzycisk>
        <OdsylaczPrzycisk adres={sciezka("dokumentacja")} wariant="drugorzedny">
          Przeczytaj dokumentację
        </OdsylaczPrzycisk>
      </Wezwanie>
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
