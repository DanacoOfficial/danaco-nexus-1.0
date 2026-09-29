// „Do pracy i do życia. W jednej rozmowie.” — funkcje w grupach tematycznych.
//
// Siedemnaście kart w jednej siatce to kilka ekranów tego samego kształtu. Każda grupa to rząd: z jednej strony dwa–cztery
// banery, z drugiej nagłówek grupy, zdanie streszczenia i animowana karta pracy (polecenie →
// kroki narzędzi → wynik). Strony panelu zmieniają się co rząd, żeby przewijanie nie było
// oglądaniem tego samego kształtu. Nazwy kroków pochodzą z kart grupy (`nazwyNarzedzi`), więc
// animacja pokazuje wyłącznie narzędzia, o których karta już mówi.

import { useEffect, useState } from "react";
import { CheckIcon, DownloadIcon } from "../components/icons";
import { LICZBA_PROGRAMOW } from "../dane/narzedzia";
import { kaskada, ograniczonyRuch, useWidocznosc } from "../ruch";
import { GRUPY_FUNKCJI, kartyBezGrupy, kartyGrupy, type GrupaFunkcji } from "./grupyFunkcji";
import { Naglowek, nazwyNarzedzi, Sekcja } from "./sekcje";
import { type Karta } from "./tresc";
import { tlo } from "./uzyj";
import "./akcja.css";

/** Barwy legendy kart: Apricot znaczy życie, Sky pracę (tokeny marki, bez wartości własnych). */
const BARWA_ZYCIE = "var(--color-brand-apricot)";
const BARWA_PRACA = "var(--color-brand-sky)";

const barwa = (rodzaj: Karta["rodzaj"]) => (rodzaj === "zycie" ? BARWA_ZYCIE : BARWA_PRACA);

/** Najwyżej cztery kroki w karcie pracy — dłuższa lista nie mieści się w jednym spojrzeniu. */
const NAJWIECEJ_KROKOW = 4;
/** Takt animacji karty pracy. */
const TAKT_MS = 1100;

function krokiGrupy(karty: Karta[]): string[] {
  const nazwy = karty.flatMap((karta) => nazwyNarzedzi(karta.narzedzia).split(" · "));
  return [...new Set(nazwy)].slice(0, NAJWIECEJ_KROKOW);
}

/** Karta pracy: polecenie, kroki narzędzi po kolei i wynik. Gra tylko w polu widzenia.
 *
 * Na telefonie jej nie ma: tam grupy stoją jedna pod drugą, a sześć okien animacji
 * wydłużało sekcję o półtora ekranu, nie mówiąc nic ponad nagłówek i karty grupy. */
function KartaPracy({ grupa, kroki, akcent }: { grupa: GrupaFunkcji; kroki: string[]; akcent: string }) {
  const [okno, widoczne] = useWidocznosc<HTMLDivElement>({ ciagla: true });
  // Faza 0: dymek się pisze; 1..n: trwa krok n; n+1 i dalej: wynik stoi, potem pętla od nowa.
  const koniec = kroki.length + 1;
  // Przebieg to faza 0..koniec+2; licznik taktów prowadzi obie wartości naraz.
  const dlugosc = koniec + 3;
  const [takt, setTakt] = useState<number | null>(null);

  useEffect(() => {
    if (!widoczne || ograniczonyRuch()) {
      setTakt(null);
      return;
    }
    setTakt(0);
    const zegar = window.setInterval(() => setTakt((n) => (n ?? 0) + 1), TAKT_MS);
    return () => window.clearInterval(zegar);
  }, [widoczne]);

  // Poza kadrem i przy ograniczonym ruchu karta stoi w stanie końcowym: wszystko zrobione.
  const faza = takt === null ? koniec : takt % dlugosc;
  const przebieg = takt === null ? -1 : Math.floor(takt / dlugosc);
  const gotowe = faza >= koniec;
  return (
    <div
      ref={okno}
      aria-hidden="true"
      className="funkcje-okno mt-6 hidden p-5 sm:block md:p-6"
      style={{ "--akcent": akcent } as React.CSSProperties}
    >
      <span className="funkcje-kula -top-1/4 -right-1/4" />
      <span className="funkcje-kula -bottom-1/3 -left-1/4" data-druga="" />
      <div className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-line" />
        <span className="size-2.5 rounded-full bg-line" />
        <span className="size-2.5 rounded-full bg-line" />
      </div>
      <p
        key={przebieg}
        className="funkcje-dymek mt-5 ml-auto w-fit max-w-[85%] rounded-lg rounded-br-sm bg-accent-fill px-4 py-2.5 text-sm font-medium text-on-accent"
      >
        {grupa.zlecenie}
      </p>
      <ul className="mt-5 space-y-2.5">
        {kroki.map((krok, indeks) => {
          const stan = faza > indeks + 1 ? "gotowy" : faza === indeks + 1 ? "trwa" : "czeka";
          return (
            <li key={krok} className="funkcje-krok flex items-center gap-3 text-sm" data-stan={stan}>
              <span
                className="grid size-6 shrink-0 place-items-center rounded-full border border-line bg-app/60"
                style={stan === "gotowy" ? { background: akcent, borderColor: akcent } : undefined}
              >
                {stan === "gotowy" ? (
                  <CheckIcon size={13} className="text-app" />
                ) : stan === "trwa" ? (
                  <span
                    className="funkcje-krecenie size-3.5 rounded-full border-2 border-line"
                    style={{ borderTopColor: akcent }}
                  />
                ) : null}
              </span>
              <span className={stan === "czeka" ? "text-muted" : "text-fg"}>{krok}</span>
            </li>
          );
        })}
      </ul>
      <p
        className="funkcje-wynik mt-5 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-xs text-fg"
        style={{ borderColor: akcent, background: `color-mix(in srgb, ${akcent} 14%, transparent)` }}
        data-gotowe={gotowe ? "true" : "false"}
      >
        <DownloadIcon size={14} />
        {grupa.wynik}
      </p>
    </div>
  );
}

function KartaFunkcji({ karta, szeroka, indeks, widoczne }: { karta: Karta; szeroka: boolean; indeks: number; widoczne: boolean }) {
  return (
    <article
      className={`landing-karta karta-akcji ui-ujawnij flex flex-col p-6 ${szeroka ? "sm:col-span-2" : ""}`}
      data-widoczny={widoczne ? "true" : "false"}
      style={{ ...kaskada(indeks + 1), "--akcent": barwa(karta.rodzaj) } as React.CSSProperties}
    >
      {/* Kropka niesie całą informację o rodzaju karty, więc musi mieć nazwę dla
          czytnika ekranu. Samo `aria-label` na `span` bez roli jest jednak zakazane
          (ARIA in HTML) i narzędzia zgłaszają to jako błąd — rolę `img` atrybut ma
          dozwoloną i dokładnie o to tu chodzi: znak graficzny z podpisem. */}
      <span
        role="img"
        className="karta-akcji-kropka size-2.5 rounded-full"
        style={{ background: barwa(karta.rodzaj) }}
        aria-label={karta.rodzaj === "zycie" ? "Życie" : "Praca"}
      />
      <h4 className="karta-akcji-tytul mt-4 font-heading text-xl font-bold tracking-tight text-balance">{karta.naglowek}</h4>
      <p className="mt-2.5 leading-relaxed text-muted">{karta.opis}</p>
      <p className="mt-auto pt-5 font-mono text-xs text-subtle">{nazwyNarzedzi(karta.narzedzia)}</p>
    </article>
  );
}

function RzadGrupy({ grupa, karty, indeks }: { grupa: GrupaFunkcji; karty: Karta[]; indeks: number }) {
  const [rzad, widoczne] = useWidocznosc<HTMLDivElement>({ margines: "0px 0px -10% 0px" });
  const prawa = indeks % 2 === 1;
  // Akcent panelu idzie za przewagą kart: więcej „życia” — Apricot, więcej „pracy” — Sky.
  const zycia = karty.filter((karta) => karta.rodzaj === "zycie").length;
  const akcent = zycia * 2 > karty.length ? BARWA_ZYCIE : zycia * 2 === karty.length ? "var(--color-brand-iris)" : BARWA_PRACA;
  const kroki = krokiGrupy(karty);
  return (
    <div
      ref={rzad}
      className="grid gap-8 lg:grid-cols-12 lg:gap-10 lg:items-start"
      aria-labelledby={`grupa-${grupa.id}`}
      role="group"
    >
      <div
        className={`funkcje-wjazd lg:sticky lg:top-28 lg:col-span-5 ${prawa ? "lg:order-2" : ""}`}
        data-widoczny={widoczne ? "true" : "false"}
        data-strona={prawa ? "prawa" : "lewa"}
      >
        <p className="flex items-center gap-2.5 text-xs font-semibold tracking-[0.08em] uppercase" style={{ color: akcent }}>
          <span className="font-mono">{String(indeks + 1).padStart(2, "0")}</span>
          <span className="h-px w-8" style={{ background: akcent }} />
          {grupa.nad}
        </p>
        <h3 id={`grupa-${grupa.id}`} className="mt-3 font-heading text-2xl font-bold tracking-tight text-balance md:text-3xl">
          {grupa.tytul}
        </h3>
        <p className="mt-3 leading-relaxed text-muted text-pretty">{grupa.komunikat}</p>
        <KartaPracy grupa={grupa} kroki={kroki} akcent={akcent} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
        {karty.map((karta, pozycja) => (
          <KartaFunkcji
            key={karta.naglowek}
            karta={karta}
            // Nieparzysta liczba kart: pierwsza bierze cały rząd, reszta idzie parami.
            szeroka={karty.length % 2 === 1 && pozycja === 0}
            indeks={pozycja}
            widoczne={widoczne}
          />
        ))}
      </div>
    </div>
  );
}

/** Funkcje w grupach. Kropka Apricot oznacza życie, Sky pracę. */
export function SekcjaFunkcje() {
  const reszta = kartyBezGrupy();
  return (
    <Sekcja id="funkcje" className="landing-tlo" style={tlo("szklo-kafle", 0.6)}>
      <Naglowek
        nad="Funkcje"
        tytul="Do pracy i do życia. W jednej rozmowie."
        akapit={`Nexus ma ${LICZBA_PROGRAMOW} programów serwera i sam dobiera te, których wymaga zadanie. Ty piszesz albo mówisz jednym zdaniem, co ma powstać.`}
      />
      <p className="mt-6 flex flex-wrap items-center gap-5 text-sm text-muted">
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: BARWA_ZYCIE }} /> Życie
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: BARWA_PRACA }} /> Praca
        </span>
      </p>
      <div className="mt-12 space-y-16 md:space-y-20">
        {GRUPY_FUNKCJI.map((grupa, indeks) => {
          const ostatnia = indeks === GRUPY_FUNKCJI.length - 1;
          // Karta dopisana w tresc.ts, a nieprzydzielona do grupy, nie znika — staje w ostatniej.
          const karty = ostatnia ? [...kartyGrupy(grupa), ...reszta] : kartyGrupy(grupa);
          return <RzadGrupy key={grupa.id} grupa={grupa} karty={karty} indeks={indeks} />;
        })}
      </div>
    </Sekcja>
  );
}
