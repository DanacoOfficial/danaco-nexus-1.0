// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/install-section.tsx
// Responsibility:   Implements install-section.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
// Sekcja „Instalacja”: jedno okno aplikacji dodawane z przeglądarki (PWA).
// Treść: landing/LANDING_PAGE_SPEC.md, rozdz. 7.9.

import { useEffect, useState, type ComponentType } from "react";
import { CloudIcon, InstallIcon, ShareIcon } from "../components/icons";
import { isIos, isStandalone, usePwa } from "../pwa";
import { kaskada, PrzejscieWidoku, useWidocznosc, ZnakRuchu } from "../motion";
import { DevicesIcon, GlobeIcon, PhoneIcon, WindowsIcon, type IconProps } from "../shell/icons";
import { ADRES_ZALOZENIA_KONTA } from "../account-home";
import { SCIEZKA } from "../shell/route";
import { PokazInstalacji } from "./show-installation";
import { Naglowek, Sekcja } from "./sections";

type Platforma = "windows" | "android" | "ios";

const KROKI: Record<Platforma, { etykieta: string; ikona: ComponentType<IconProps>; kroki: string[] }> = {
  windows: {
    etykieta: "Windows",
    ikona: WindowsIcon,
    kroki: [
      "Otwórz app.danaco-nexus.pl w Edge lub Chrome.",
      "Kliknij „Pobierz Nexus”.",
      "Nexus otworzy się we własnym oknie i trafi do menu Start.",
    ],
  },
  android: {
    etykieta: "Android",
    ikona: PhoneIcon,
    kroki: [
      "Otwórz app.danaco-nexus.pl w Chrome.",
      "Stuknij „Pobierz Nexus”.",
      "Potwierdź, a ikona pojawi się na ekranie głównym.",
    ],
  },
  ios: {
    etykieta: "iPhone i iPad",
    ikona: PhoneIcon,
    kroki: ["Otwórz app.danaco-nexus.pl w Safari.", "Stuknij Udostępnij.", "Wybierz „Do ekranu początkowego”, potem „Dodaj”."],
  },
};

/** Trzy rzeczy, które warto wiedzieć po krokach instalacji. */
const ZALETY_INSTALACJI: { tytul: string; opis: string; ikona: ComponentType<IconProps> }[] = [
  {
    tytul: "Pracujesz tam, gdzie Ci wygodnie",
    opis: "Przeglądarka, własne okno, aplikacja na Androida, Nexus Desktop na Windows albo dodatek do przeglądarki. Wszędzie czeka na Ciebie Twoje konto i cała dotychczasowa praca.",
    ikona: CloudIcon,
  },
  {
    tytul: "Zaczynasz na telefonie, kończysz na komputerze",
    opis: "Rozmowy i pliki są wspólne dla wszystkich Twoich urządzeń, więc pracę kontynuujesz tam, gdzie akurat jesteś.",
    ikona: DevicesIcon,
  },
  {
    tytul: "Instalacja nie jest konieczna",
    opis: "Nexus działa również w zwykłej karcie przeglądarki, bez instalowania czegokolwiek.",
    ikona: GlobeIcon,
  },
];

/** Platforma gościa — wybiera zakładkę startową. */
function platformaGoscia(): Platforma {
  if (isIos()) return "ios";
  return /Android/i.test(navigator.userAgent) ? "android" : "windows";
}

export const GLOWNY =
  "ui-nacisk inline-flex items-center justify-center gap-2 rounded-full bg-accent-fill font-medium text-on-accent transition-colors hover:bg-accent-fill-hover";
const DRUGI =
  "ui-nacisk inline-flex items-center justify-center gap-2 rounded-full border border-line-strong font-medium transition-colors hover:bg-hover";

/**
 * Moment „instalacja zakończona”: znak ląduje w miejscu przycisku po zdarzeniu `appinstalled`.
 * Znak jest ozdobą — potwierdzenie słowne stoi obok, w tekście przycisku.
 */
function MomentInstalacji() {
  const [zainstalowana, setZainstalowana] = useState(false);
  useEffect(() => {
    const gotowe = () => setZainstalowana(true);
    window.addEventListener("appinstalled", gotowe);
    return () => window.removeEventListener("appinstalled", gotowe);
  }, []);
  if (!zainstalowana) return null;
  return <ZnakRuchu moment="instalacja" rozmiar={32} />;
}

/**
 * Główne wezwanie strony. Gdy przeglądarka udostępnia własny monit instalacji — wywołuje go;
 * w pozostałych przypadkach prowadzi do kroków w sekcji „Instalacja”.
 */
export function PrzyciskInstalacji({
  rozmiar = "duzy",
  adres = "#instalacja",
  nazwa = "Pobierz Nexus",
  drugorzedny = false,
}: {
  rozmiar?: "duzy" | "maly";
  /** Kroki instalacji: kotwica na stronie produktu, z innych stron „/#instalacja”. */
  adres?: string;
  /** Etykieta przycisku; pierwszy ekran ma obok „Otwórz Nexusa”, więc wystarcza mu „Pobierz”. */
  nazwa?: string;
  /** Wygląd drugiego przycisku (obrys), gdy główną akcją obok jest otwarcie aplikacji. */
  drugorzedny?: boolean;
}) {
  const pwa = usePwa();
  // W pasku (`maly`) przycisk jest niższy i nie łamie się — dwa słowa mieszczą się także na telefonie.
  const maly = rozmiar === "maly";
  const wymiar = maly ? "h-9 shrink-0 whitespace-nowrap px-4 text-sm" : "h-12 w-full px-6 sm:w-auto";
  const styl = drugorzedny ? DRUGI : GLOWNY;

  if (isStandalone()) {
    // Aplikacja zainstalowana: obok „Otwórz Nexusa” drugi przycisk otwarcia byłby powtórzeniem.
    if (drugorzedny) return null;
    return (
      <a href={SCIEZKA.czat} className={`${GLOWNY} ${wymiar}`}>
        Otwórz<span className={maly ? "hidden sm:inline" : ""}> aplikację</span>
      </a>
    );
  }
  if (pwa.canInstall) {
    return (
      <button type="button" className={`${styl} ${wymiar}`} onClick={() => void pwa.install()}>
        <InstallIcon size={maly ? 16 : 18} /> {nazwa}
      </button>
    );
  }
  return (
    <a href={adres} className={`${styl} ${wymiar}`}>
      {nazwa}
    </a>
  );
}

export function InstallSection() {
  const [platforma, setPlatforma] = useState<Platforma>("windows");
  const [kroki, widoczne] = useWidocznosc<HTMLOListElement>();
  const [zalety, zaletyWidoczne] = useWidocznosc<HTMLUListElement>();

  useEffect(() => setPlatforma(platformaGoscia()), []);

  const wybrana = KROKI[platforma];
  return (
    <Sekcja id="instalacja">
      {/* Nagłówek na całą szerokość pasma, pod nim dwie kolumny: system i kroki po lewej, pokaz
        instalacji po prawej, wyśrodkowane względem siebie. Na telefonie pokaz wchodzi zaraz pod
        nagłówek – widać, o czym mowa, zanim przyjdą kroki. */}
      <Naglowek
        nad="Zawsze pod ręką"
        tytul="Nexus na każdym Twoim urządzeniu"
        akapit="Nexusa instalujesz prosto z przeglądarki, w kilka sekund i bez sklepu z aplikacjami. Na pulpicie albo ekranie głównym pojawi się ikona, a aplikacja otworzy się we własnym oknie. Na telefonie, tablecie i komputerze czekają na Ciebie Twoje rozmowy i pliki. Jeśli chcesz, dodasz też aplikację na Androida, Nexus Desktop na Windows albo dodatek do przeglądarki."
      />
      <div className="mt-12 grid grid-cols-1 items-center gap-10 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-14">
        <div className="min-w-0 lg:order-2">
          <PokazInstalacji />
        </div>

        <div className="min-w-0 lg:order-1">
          {/* Na telefonie trzy zakładki nie mieszczą się w jednym wierszu: „iPhone i iPad”
            łamało się na dwie linijki i odrywało od swojej ikony. Etykiety zostają więc
            w całości, a sam wiersz zawija się na kolejną linijkę – przewijanie w bok ucinało
            ostatnią zakładkę przy krawędzi i wyglądało jak usterka. */}
          <div role="tablist" aria-label="System urządzenia" className="flex flex-wrap gap-2">
            {(Object.keys(KROKI) as Platforma[]).map((klucz) => {
              const { etykieta, ikona: Ikona } = KROKI[klucz];
              const aktywna = klucz === platforma;
              return (
                <button
                  key={klucz}
                  type="button"
                  role="tab"
                  aria-selected={aktywna}
                  onClick={() => setPlatforma(klucz)}
                  className={`ui-nacisk inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors ${
                    aktywna
                      ? "border-transparent bg-accent-soft text-accent"
                      : "border-line text-muted hover:border-line-strong hover:bg-hover hover:text-fg"
                  }`}
                >
                  <Ikona size={16} /> {etykieta}
                </button>
              );
            })}
          </div>
          {/* Zmiana systemu to zmiana widoku: stare kroki gasną, nowe wchodzą (motion, sekcja „Przejścia między widokami”). */}
          <PrzejscieWidoku klucz={platforma}>
            <ol ref={kroki} className="mt-6 grid gap-3 md:grid-cols-3 lg:grid-cols-1">
              {wybrana.kroki.map((krok, indeks) => (
                <li
                  key={krok}
                  className="landing-karta ui-ujawnij p-5"
                  data-widoczny={widoczne ? "true" : "false"}
                  style={kaskada(indeks)}
                >
                  <span className="font-heading text-sm font-bold text-accent tabular-nums">Krok {indeks + 1}</span>
                  <p className="mt-1.5 leading-relaxed">
                    {indeks === 1 && platforma === "ios" ? (
                      <>
                        Stuknij <ShareIcon size={15} className="inline align-[-3px]" /> Udostępnij.
                      </>
                    ) : (
                      krok
                    )}
                  </p>
                </li>
              ))}
            </ol>
          </PrzejscieWidoku>
          <div className="mt-8 flex items-center gap-3">
            <PrzyciskInstalacji />
            <MomentInstalacji />
          </div>
        </div>
      </div>

      {/* Jedna instalacja, jedno konto: pakiety dla urządzeń (APK, instalator, rozszerzenie)
          wyglądałyby na osobne produkty, a praca i tak odbywa się po stronie usługi. */}
      <ul ref={zalety} className="mt-14 grid gap-4 md:grid-cols-3">
        {ZALETY_INSTALACJI.map(({ tytul, opis, ikona: Ikona }, indeks) => (
          <li
            key={tytul}
            className="landing-karta karta-akcji ui-ujawnij flex gap-4 p-5"
            data-widoczny={zaletyWidoczne ? "true" : "false"}
            style={kaskada(indeks)}
          >
            <span className="karta-akcji-kropka karta-akcji-znak grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <Ikona size={19} />
            </span>
            <span>
              <span className="karta-akcji-tytul block font-heading font-semibold">{tytul}</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">{opis}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-center text-sm text-muted">
        Chcesz najpierw zobaczyć Nexusa w działaniu?{" "}
        <a href={ADRES_ZALOZENIA_KONTA} className="odsylacz-w-tekscie">
          Załóż konto Nexus Home
        </a>{" "}
        i otwórz go w karcie przeglądarki.
      </p>
    </Sekcja>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
