// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/landing/section-commands.tsx
// Responsibility:   Implements section-commands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// „Wszystko, czego potrzebujesz. W jednym miejscu” — przykłady poleceń w sześciu tematach i pokaz na żywo.
//
// Po lewej tematy (każdy z własną ikoną i barwą) i trzy polecenia wybranego tematu, po prawej
// okno rozmowy: polecenie wpisuje się w pole wiadomości, Nexus odhacza kolejne kroki i oddaje
// wynik — plik albo wpis. Pokaz sam przechodzi przez wszystkie osiemnaście poleceń; staje pod
// kursorem, poza ekranem, po „Wstrzymaj” i przy ograniczonym ruchu (wtedy od razu stan końcowy).

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckIcon, DownloadIcon, FileIcon, Logo, PauseIcon, PlayIcon, SendIcon, SunIcon } from "../components/icons";
import { ArrowRightIcon, BellIcon, ImageIcon, LanguageIcon, LayoutIcon, ScanIcon } from "../shell/icons";
import { ograniczonyRuch, useWidocznosc } from "../motion";
import { TEMATY_POLECEN, WSZYSTKIE_POLECENIA, type IkonaTematu } from "./commands";
import { Naglowek, Sekcja, wstep } from "./sections";
import { WSTEPY_SEKCJI } from "./content";
// Obrót i unoszenie (`funkcje-obrot`, `funkcje-unoszenie`) są wspólne z sekcją Funkcje.
import "./action.css";
import "./commands.css";
import { MediumSekcji } from "./animations/media-sections";

/** Takt pisania jednego znaku i czasy przejść pokazu (ms). */
const ZNAK_MS = 38;
const WYSLANIE_MS = 450;
const KROK_MS = 820;
const WYNIK_MS = 3200;

const IKONY: Record<IkonaTematu, (rozmiar: number) => ReactNode> = {
  zdjecie: (r) => <ImageIcon size={r} />,
  skan: (r) => <ScanIcon size={r} />,
  pismo: (r) => <LanguageIcon size={r} />,
  grafika: (r) => <LayoutIcon size={r} />,
  dom: (r) => <SunIcon size={r} />,
  plan: (r) => <BellIcon size={r} />,
};

/** Stan pokazu: które polecenie, ile znaków już wpisano, na którym kroku jest praca. */
interface StanPokazu {
  indeks: number;
  znaki: number;
  /** -1: polecenie jeszcze w polu wiadomości; 0..n-1: trwa krok; n: wynik gotowy. */
  krok: number;
}

function stanKoncowy(indeks: number): StanPokazu {
  const { temat, polecenie } = WSZYSTKIE_POLECENIA[indeks];
  const p = TEMATY_POLECEN[temat].polecenia[polecenie];
  return { indeks, znaki: p.tresc.length, krok: p.kroki.length };
}

function stanPoczatkowy(indeks: number): StanPokazu {
  return ograniczonyRuch() ? stanKoncowy(indeks) : { indeks, znaki: 0, krok: -1 };
}

export function SekcjaPolecen() {
  const [okno, widocznaSurowo, zmierzone] = useWidocznosc<HTMLDivElement>({ ciagla: true });
  // Po hydratacji okno jest „widoczne” z założenia, dopóki obserwator nie zmierzy – pokaz rusza dopiero po pomiarze.
  const widoczne = widocznaSurowo && zmierzone;
  const [stan, setStan] = useState<StanPokazu>(() => stanKoncowy(0));
  const [wstrzymany, setWstrzymany] = useState(false);
  const [podKursorem, setPodKursorem] = useState(false);

  const { temat: indeksTematu, polecenie: indeksPolecenia } = WSZYSTKIE_POLECENIA[stan.indeks];
  const temat = TEMATY_POLECEN[indeksTematu];
  const polecenie = temat.polecenia[indeksPolecenia];
  const liczbaKrokow = polecenie.kroki.length;
  const biegnie = widoczne && !wstrzymany && !podKursorem && !ograniczonyRuch();

  // Pierwsze wejście w kadr zaczyna pokaz od pisania; do tego czasu okno stoi w stanie końcowym,
  // więc bez skryptu i przy ograniczonym ruchu widać pełne polecenie, kroki i wynik.
  const [ruszyl, setRuszyl] = useState(false);
  useEffect(() => {
    if (!widoczne || ruszyl || ograniczonyRuch()) return;
    setRuszyl(true);
    setStan(stanPoczatkowy(0));
  }, [widoczne, ruszyl]);

  useEffect(() => {
    if (!biegnie || !ruszyl) return;
    let czas: number;
    let nastepny: () => StanPokazu;
    if (stan.krok === -1 && stan.znaki < polecenie.tresc.length) {
      czas = ZNAK_MS;
      nastepny = () => ({ ...stan, znaki: stan.znaki + 1 });
    } else if (stan.krok === -1) {
      czas = WYSLANIE_MS;
      nastepny = () => ({ ...stan, krok: 0 });
    } else if (stan.krok < liczbaKrokow) {
      czas = KROK_MS;
      nastepny = () => ({ ...stan, krok: stan.krok + 1 });
    } else {
      czas = WYNIK_MS;
      nastepny = () => stanPoczatkowy((stan.indeks + 1) % WSZYSTKIE_POLECENIA.length);
    }
    const zegar = window.setTimeout(() => setStan(nastepny()), czas);
    return () => window.clearTimeout(zegar);
  }, [biegnie, ruszyl, stan, polecenie.tresc.length, liczbaKrokow]);

  const wybierz = (tematIdx: number, polecenieIdx: number) => {
    const indeks = WSZYSTKIE_POLECENIA.findIndex((p) => p.temat === tematIdx && p.polecenie === polecenieIdx);
    setRuszyl(true);
    setStan(stanPoczatkowy(indeks));
  };

  // Na telefonie tematy stoją w przewijanym pasku — wybrany temat wjeżdża w kadr paska
  // (przewija się sam pasek, nie strona).
  const pasekTematow = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const pasek = pasekTematow.current;
    if (!pasek || pasek.scrollWidth <= pasek.clientWidth) return;
    const pozycja = pasek.children[indeksTematu] as HTMLElement | undefined;
    if (pozycja) pasek.scrollTo({ left: pozycja.offsetLeft - 20, behavior: ograniczonyRuch() ? "auto" : "smooth" });
  }, [indeksTematu]);

  const wyslane = stan.krok >= 0;
  const gotowe = stan.krok >= liczbaKrokow;

  return (
    <Sekcja id={WSTEPY_SEKCJI.wszystko.id} className="polecenia-sekcja pt-10! md:pt-14!">
      <Naglowek nad="Zobacz w działaniu" {...wstep("wszystko")} />
      <MediumSekcji klucz="wszystko" />
      <p className="mt-8 text-muted">
        Mów do Nexusa tak, jak mówisz do drugiej osoby. Wybierz temat i zobacz, jak jedno polecenie zamienia się w gotowy
        rezultat.
      </p>
      <div className="mt-8 grid grid-cols-1 gap-8 lg:mt-16 lg:grid-cols-12 lg:gap-10">
        <div className="min-w-0 lg:col-span-5">
          {/* Tematy: na telefonie poziomy pasek, na komputerze siatka dwóch kolumn. */}
          <ul
            ref={pasekTematow}
            className="relative -mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0"
            aria-label="Tematy przykładów"
          >
            {TEMATY_POLECEN.map((t, indeks) => {
              const aktywny = indeks === indeksTematu;
              return (
                <li key={t.id} className="shrink-0 snap-start">
                  <button
                    type="button"
                    className="polecenia-temat flex h-full w-full items-center gap-3 rounded-2xl border border-line px-3.5 py-3 text-left"
                    aria-pressed={aktywny}
                    onClick={() => wybierz(indeks, 0)}
                    style={{ "--barwa": t.barwa } as React.CSSProperties}
                  >
                    <span className="polecenia-temat-ikona grid size-10 shrink-0 place-items-center rounded-xl">
                      {IKONY[t.ikona](20)}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-heading text-[0.9375rem] leading-tight font-semibold whitespace-nowrap sm:whitespace-normal">{t.nazwa}</span>
                      <span className="polecenia-temat-postep mt-1.5 flex gap-1" aria-hidden="true">
                        {t.polecenia.map((p, pi) => (
                          <span
                            key={p.tresc}
                            className="h-1 w-5 rounded-full"
                            data-stan={aktywny && pi < indeksPolecenia ? "gotowe" : aktywny && pi === indeksPolecenia ? "trwa" : "czeka"}
                          />
                        ))}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <ol className="mt-6 space-y-2.5" aria-label={`Polecenia: ${temat.nazwa}`} style={{ "--barwa": temat.barwa } as React.CSSProperties}>
            {temat.polecenia.map((p, indeks) => {
              const aktywne = indeks === indeksPolecenia;
              return (
                <li key={p.tresc}>
                  <button
                    type="button"
                    className="polecenia-przyklad group flex w-full items-center gap-4 rounded-2xl border border-line px-4 py-3.5 text-left"
                    aria-pressed={aktywne}
                    onClick={() => wybierz(indeksTematu, indeks)}
                  >
                    <span className="polecenia-przyklad-numer font-mono text-xs tabular-nums">{String(indeks + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-heading font-semibold">„{p.tresc}”</span>
                      <span className="mt-0.5 block text-sm text-muted">{p.wynik.opis}</span>
                    </span>
                    <ArrowRightIcon size={16} className="polecenia-przyklad-strzalka shrink-0" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <div
            ref={okno}
            aria-hidden="true"
            className="polecenia-okno"
            style={{ "--barwa": temat.barwa } as React.CSSProperties}
            onMouseEnter={() => setPodKursorem(true)}
            onMouseLeave={() => setPodKursorem(false)}
          >
            <span className="polecenia-poswiata" />
            <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
              <span className="flex gap-1.5">
                <span className="size-2.5 rounded-full bg-line" />
                <span className="size-2.5 rounded-full bg-line" />
                <span className="size-2.5 rounded-full bg-line" />
              </span>
              <span className="text-sm text-muted">Nowa rozmowa</span>
              <span className="polecenia-temat-znak ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold">
                {IKONY[temat.ikona](13)}
                {temat.nazwa}
              </span>
            </div>

            <div className="polecenia-rozmowa flex flex-col gap-4 px-5 py-6 md:px-7">
              {wyslane && (
                <p
                  key={`dymek-${stan.indeks}`}
                  className="polecenia-dymek ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent-fill px-4 py-2.5 font-medium text-on-accent"
                >
                  {polecenie.tresc}
                </p>
              )}
              {wyslane && (
                <div key={`praca-${stan.indeks}`} className="polecenia-odpowiedz flex gap-3">
                  <Logo size={26} className="mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{gotowe ? "Gotowe." : "Nexus pracuje…"}</p>
                    <ul className="mt-3 space-y-2">
                      {polecenie.kroki.map((krok, indeks) => {
                        const stanKroku = stan.krok > indeks ? "gotowy" : stan.krok === indeks ? "trwa" : "czeka";
                        return (
                          <li key={krok.tekst} className="polecenia-krok flex items-center gap-2.5 text-sm" data-stan={stanKroku}>
                            <span className="polecenia-krok-znak grid size-5 shrink-0 place-items-center rounded-full">
                              {stanKroku === "gotowy" ? <CheckIcon size={12} /> : stanKroku === "trwa" ? <span className="polecenia-krecenie size-3 rounded-full" /> : null}
                            </span>
                            {krok.tekst}
                          </li>
                        );
                      })}
                    </ul>
                    {gotowe && (
                      <div className="polecenia-wynik mt-4 flex items-center gap-3 rounded-2xl border px-4 py-3">
                        <span className="polecenia-wynik-ikona grid size-10 shrink-0 place-items-center rounded-xl">
                          <FileIcon size={20} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{polecenie.wynik.plik}</span>
                          <span className="block text-xs text-muted">{polecenie.wynik.opis}</span>
                        </span>
                        <span className="polecenia-wynik-pobierz inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold sm:px-3">
                          <DownloadIcon size={13} />
                          <span className="hidden sm:inline">Pobierz</span>
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {!wyslane && (
                <p className="polecenia-podpowiedz m-auto max-w-xs text-center text-sm text-subtle">
                  Wystarczy jedno zdanie. Nexus zajmie się resztą i odda Ci gotowy rezultat.
                </p>
              )}
            </div>

            <div className="border-t border-line px-4 py-3.5 md:px-5">
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-app/60 py-2 pr-2 pl-4">
                <span className="min-h-6 min-w-0 flex-1 truncate">
                  {wyslane ? (
                    <span className="text-subtle">Napisz, co ma powstać…</span>
                  ) : (
                    <>
                      {polecenie.tresc.slice(0, stan.znaki)}
                      <span className="polecenia-kursor" />
                    </>
                  )}
                </span>
                <span
                  className="polecenia-wyslij grid size-9 shrink-0 place-items-center rounded-xl"
                  data-gotowy={!wyslane && stan.znaki === polecenie.tresc.length ? "true" : "false"}
                >
                  <SendIcon size={16} />
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setWstrzymany((w) => !w)}
              className="polecenia-sterowanie inline-flex h-9 items-center gap-2 rounded-full border border-line px-3.5 text-sm text-muted"
              aria-label={wstrzymany ? "Wznów pokaz przykładów" : "Wstrzymaj pokaz przykładów"}
            >
              {wstrzymany ? <PlayIcon size={14} /> : <PauseIcon size={14} />}
              {wstrzymany ? "Wznów pokaz" : "Wstrzymaj pokaz"}
            </button>
            <span className="ml-auto font-mono text-xs text-subtle tabular-nums" aria-hidden="true">
              {String(stan.indeks + 1).padStart(2, "0")} / {WSZYSTKIE_POLECENIA.length}
            </span>
          </div>
        </div>
      </div>
    </Sekcja>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
