// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/metadata.tsx
// Responsibility:   Implements metadata.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Metadane modułów ładowane od razu (nawigacja, paleta, ustawienia), bez kodu stron.
//
// Strony modułów wczytuje rejestr (registry.ts) na żądanie, dlatego to, co pasek boczny
// musi znać przed wejściem do modułu – identyfikator, nazwę, opis, kolejność i ikonę –
// leży tu, a nie w `<moduł>/index.tsx` razem z kodem strony. Zgodność z eksportami
// `module` w katalogach modułów pilnuje test `registry-modules.test.tsx`: zmiana nazwy
// albo opisu w module bez zmiany tutaj kończy się czerwonym testem.

import type { ComponentType, SVGProps } from "react";
import { CloudIcon } from "../components/icons";
import { LICZBA_NARZEDZI } from "../data/tools";
import { DevicesIcon, SettingsIcon } from "../shell/icons";
import { CalendarIcon, MailIcon } from "./_office/icons";
import { FilmIcon, GlobeIcon, ImageIcon, ScissorsIcon, TranslateIcon } from "./_creative/icons";
import { SparkIcon } from "./capabilities/icons";
import { LibraryIcon, ResearchIcon } from "./research/icons";
import { liczbaNarzedzi } from "../data/inflection";

type Ikona = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

/** Metadane modułu – `NexusModule` bez strony. */
export interface MetadaneModulu {
  id: string;
  aliasy?: readonly string[];
  label: string;
  description: string;
  icon: Ikona;
  order: number;
}

function Obrys({ size, grubosc = 1.75, aria = true, children, ...reszta }: SVGProps<SVGSVGElement> & { size: number; grubosc?: number; aria?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={grubosc}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={aria ? "true" : undefined}
      {...reszta}
    >
      {children}
    </svg>
  );
}

// Ikony, które w modułach są zdefiniowane w samym `index.tsx` (razem z kodem strony).
const AgenciIkona: Ikona = ({ size = 20, ...reszta }) => (
  <Obrys size={size} {...reszta}>
    <circle cx="12" cy="5" r="2.5" />
    <circle cx="5" cy="18" r="2.5" />
    <circle cx="12" cy="18" r="2.5" />
    <circle cx="19" cy="18" r="2.5" />
    <path d="M12 7.5v8M12 11H6.5a1.5 1.5 0 0 0-1.5 1.5v3M12 11h5.5a1.5 1.5 0 0 1 1.5 1.5v3" />
  </Obrys>
);

const KodIkona: Ikona = ({ size = 20, ...reszta }) => (
  <Obrys size={size} {...reszta}>
    <path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" />
  </Obrys>
);

const PlikiIkona: Ikona = ({ size = 24, ...reszta }) => (
  <Obrys size={size} {...reszta}>
    <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2.5h7A1.5 1.5 0 0 1 19 10v7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 17Z" />
    <path d="M7 11.5h8" />
  </Obrys>
);

const PlatnosciIkona: Ikona = ({ size = 24, ...reszta }) => (
  <Obrys size={size} grubosc={1.7} aria={false} {...reszta}>
    <rect x="2.5" y="5" width="19" height="14" rx="3" />
    <path d="M2.5 10h19M6.5 15h3" />
  </Obrys>
);

export const METADANE_MODULOW: readonly MetadaneModulu[] = [
  {
    id: "pliki",
    label: "Pliki",
    description: "Wyniki pracy Nexusa i Twoje wgrane pliki: własne katalogi i projekty, wyszukiwanie, porządkowanie",
    icon: PlikiIkona,
    order: 15,
  },
  {
    id: "cloud",
    aliasy: ["chmura"],
    label: "Chmura",
    description:
      "Twoja przestrzeń w chmurze – sąsiad zakładki Pliki: wersje, udostępnianie linkiem " +
      "i synchronizacja z komputerem oraz telefonem.",
    icon: CloudIcon,
    order: 16,
  },
  {
    id: "mozliwosci",
    aliasy: ["narzedzia"],
    label: "Narzędzia",
    description: `Wszystko, co Nexus potrafi – ${liczbaNarzedzi(LICZBA_NARZEDZI)} z przykładami`,
    icon: SparkIcon,
    order: 20,
  },
  {
    id: "research",
    aliasy: ["badania"],
    label: "Badania",
    description: "Przegląd sieci i prac naukowych: badanie tematu w wielu źródłach, raport z przypisami.",
    icon: ResearchIcon,
    order: 30,
  },
  {
    id: "wiedza",
    label: "Wiedza",
    description: "Kolekcje stron, plików, prac i notatek; wyszukiwanie po znaczeniu i rozmowa z dokumentami.",
    icon: LibraryIcon,
    order: 31,
  },
  {
    id: "poczta",
    label: "Poczta",
    description: "Skrzynka e-mail: czytanie, wyszukiwanie, odpowiedzi przygotowane przez Nexusa i wysyłanie po Twoim zatwierdzeniu.",
    icon: MailIcon,
    order: 41,
  },
  {
    id: "kalendarz",
    label: "Kalendarz",
    description: "Terminy i spotkania: widok tygodnia i miesiąca, planowanie z Nexusem, synchronizacja z telefonem w planach z synchronizacją.",
    icon: CalendarIcon,
    order: 42,
  },
  {
    id: "kod",
    label: "Kod",
    description: "Praca nad repozytorium: zmiany, testy i historia sesji w jednym oknie.",
    icon: KodIkona,
    order: 60,
  },
  {
    id: "strony",
    label: "Strony",
    description: "Twórca stron WWW: opis → strona na żywo, wersje i publikacja pod adresem Nexusa.",
    icon: GlobeIcon,
    order: 61,
  },
  {
    id: "obrazy",
    label: "Obrazy",
    description: "Usuwanie i zmiana tła, gumka obiektów, powiększanie AI z porównaniem przed/po.",
    icon: ImageIcon,
    order: 62,
  },
  {
    id: "wycinanie",
    label: "Wycinanie",
    description: "Zaznacz obiekt myszką na zdjęciu albo filmie, obejrzyj maskę i powiedz Nexusowi, co z nią zrobić.",
    icon: ScissorsIcon,
    order: 63,
  },
  {
    id: "tlumacz",
    label: "Tłumacz",
    description: "Tłumaczenie tekstu na bieżąco oraz dokumentów DOCX, PPTX i PDF z zachowaniem układu.",
    icon: TranslateIcon,
    order: 64,
  },
  {
    id: "studio",
    label: "Studio",
    description:
      "Audio i wideo: transkrypcja, napisy, wycinanie fragmentów, konwersja i streszczenia nagrań, " +
      "a także montaż filmu ze zdjęć i klipów – z ruchem kamery, napisami i podkładem muzycznym.",
    icon: FilmIcon,
    order: 66,
  },
  {
    id: "agenci",
    label: "Agenci",
    description: "Twoi agenci i zadania w tle – zlecasz i wracasz po gotowy wynik.",
    icon: AgenciIkona,
    order: 70,
  },
  {
    id: "ustawienia",
    label: "Ustawienia",
    description: "Konto, wygląd, praca, głos, powiadomienia i dane",
    icon: SettingsIcon,
    order: 800,
  },
  {
    id: "urzadzenia",
    aliasy: ["sprzet"],
    label: "Sprzęt",
    description: "Telefon, Nexus Desktop i rozszerzenie przeglądarki: łączenie urządzeń, klucze, aplikacje do pobrania i powiadomienia.",
    icon: DevicesIcon,
    order: 900,
  },
  {
    id: "platnosci",
    aliasy: ["plan"],
    label: "Twój plan",
    description: "Plan, limity i wykorzystanie dostępu. Zmiany planu i płatności – w panelu konta Nexus Home.",
    icon: PlatnosciIkona,
    order: 95,
  },
];

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
