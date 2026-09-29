// Sekcja „Instalacja”: jedno okno aplikacji dodawane z przeglądarki (PWA).
// Treść: landing/LANDING_PAGE_SPEC.md, rozdz. 7.9.

import { useEffect, useState, type ComponentType } from "react";
import { InstallIcon, ShareIcon } from "../components/icons";
import { isIos, isStandalone, usePwa } from "../pwa";
import { kaskada, PrzejscieWidoku, useWidocznosc, ZnakRuchu } from "../ruch";
import { PhoneIcon, WindowsIcon, type IconProps } from "../shell/icons";
import { SCIEZKA } from "../shell/route";
import { PokazInstalacji } from "./PokazInstalacji";
import { Naglowek, Sekcja } from "./sekcje";

type Platforma = "windows" | "android" | "ios";

const KROKI: Record<Platforma, { etykieta: string; ikona: ComponentType<IconProps>; kroki: string[] }> = {
  windows: {
    etykieta: "Windows",
    ikona: WindowsIcon,
    kroki: [
      "Otwórz danaco-nexus.pl w Edge lub Chrome.",
      "Kliknij „Zainstaluj aplikację”.",
      "Nexus otworzy się we własnym oknie i trafi do menu Start.",
    ],
  },
  android: {
    etykieta: "Android",
    ikona: PhoneIcon,
    kroki: [
      "Otwórz danaco-nexus.pl w Chrome.",
      "Stuknij „Zainstaluj aplikację”.",
      "Potwierdź — ikona pojawi się na ekranie głównym.",
    ],
  },
  ios: {
    etykieta: "iPhone i iPad",
    ikona: PhoneIcon,
    kroki: ["Otwórz danaco-nexus.pl w Safari.", "Stuknij Udostępnij.", "Wybierz „Do ekranu początkowego”, potem „Dodaj”."],
  },
};

/** Platforma gościa — wybiera zakładkę startową. */
function platformaGoscia(): Platforma {
  if (isIos()) return "ios";
  return /Android/i.test(navigator.userAgent) ? "android" : "windows";
}

const GLOWNY =
  "ui-nacisk inline-flex items-center justify-center gap-2 rounded-full bg-accent-fill font-medium text-on-accent transition-colors hover:bg-accent-fill-hover";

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
export function PrzyciskInstalacji({ rozmiar = "duzy" }: { rozmiar?: "duzy" | "maly" }) {
  const pwa = usePwa();
  // W pasku (`maly`) pełna nazwa łamała się na dwa wiersze przy szerokości telefonu
  // i rozpychała nagłówek. Na wąskim ekranie zostaje samo „Zainstaluj”; pełne wezwanie
  // i tak stoi w hero kilka centymetrów niżej.
  const maly = rozmiar === "maly";
  const wymiar = maly ? "h-9 shrink-0 whitespace-nowrap px-4 text-sm" : "h-12 w-full px-6 sm:w-auto";
  const nazwa = maly ? (
    <>
      Zainstaluj<span className="hidden sm:inline"> aplikację</span>
    </>
  ) : (
    "Zainstaluj aplikację"
  );

  if (isStandalone()) {
    return (
      <a href={SCIEZKA.czat} className={`${GLOWNY} ${wymiar}`}>
        Otwórz<span className={maly ? "hidden sm:inline" : ""}> aplikację</span>
      </a>
    );
  }
  if (pwa.canInstall) {
    return (
      <button type="button" className={`${GLOWNY} ${wymiar}`} onClick={() => void pwa.install()}>
        <InstallIcon size={maly ? 16 : 18} /> {nazwa}
      </button>
    );
  }
  return (
    <a href="#instalacja" className={`${GLOWNY} ${wymiar}`}>
      {nazwa}
    </a>
  );
}

export function InstallSection() {
  const [platforma, setPlatforma] = useState<Platforma>("windows");
  const [kroki, widoczne] = useWidocznosc<HTMLOListElement>();

  useEffect(() => setPlatforma(platformaGoscia()), []);

  const wybrana = KROKI[platforma];
  return (
    <Sekcja id="instalacja">
      {/* Dwie kolumny na pełną szerokość pasma: po lewej nagłówek, system i kroki, po prawej
        pokaz instalacji. Wcześniej wszystko stało w wąskim słupku pośrodku (768 px), a nagranie
        miało 440 px. Na telefonie pokaz wchodzi zaraz pod nagłówek — widać, o czym mowa,
        zanim przyjdą kroki. */}
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:gap-y-10">
        <Naglowek
          nad="Instalacja"
          tytul="Instalacja w kilka sekund, z przeglądarki."
          akapit="Nexus pracuje na serwerze, a na urządzeniu zostaje samo okno — z ikoną na pulpicie i ekranie głównym, bez paska adresu. Sklep z aplikacjami nie bierze w tym udziału. Ta sama przestrzeń otwiera się na telefonie, tablecie i komputerze."
        />

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
          <PokazInstalacji />
        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          {/* Na telefonie trzy zakładki nie mieszczą się w jednym wierszu: „iPhone i iPad”
            łamało się na dwie linijki i odrywało od swojej ikony. Etykiety zostają więc
            w całości, a sam wiersz zawija się na kolejną linijkę — przewijanie w bok ucinało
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
          {/* Zmiana systemu to zmiana widoku: stare kroki gasną, nowe wchodzą (motion, rozdz. 13). */}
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

      {/* Jedna instalacja. Wcześniej strona proponowała jeszcze APK, instalator Windows
          i rozszerzenie — trzy pobrania, z których każde wyglądało na osobny produkt,
          a praca i tak odbywa się po stronie usługi. Pakiety dla urządzeń wracają wtedy,
          gdy będą miały własne utrzymanie i aktualizacje. */}
      <p className="mt-14 rounded-xl border border-line bg-raised/40 px-6 py-5 text-sm leading-relaxed text-muted md:px-8">
        To wszystko. Nexus ma jedną wersję: cała praca dzieje się po stronie usługi, a okno na Twoim
        urządzeniu otwiera tę samą przestrzeń na telefonie, tablecie i komputerze. Instalacja jest
        wygodą, nie warunkiem —{" "}
        <a href="/wyprobuj" className="odsylacz-w-tekscie">
          pod /wyprobuj
        </a>{" "}
        ta sama aplikacja otwiera się w karcie przeglądarki, bez konta.
      </p>
    </Sekcja>
  );
}
