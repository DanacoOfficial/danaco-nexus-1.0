// Strona dokumentu prawnego (regulamin, polityka prywatności, pliki cookie): wersja obowiązująca
// z tresc-prawna.ts, a z `?wersja=` — wersja archiwalna z /prawne/<dokument>-<wersja>.json
// (ostatnie brzmienie tej wersji, pliki z `tools/dokumenty/archiwum.mjs`). Jeden nagłówek
// pierwszego stopnia, spis rozdziałów, wykaz wcześniejszych wersji i powiązane dokumenty.
//
// Odsyłacze do wersji są zwykłymi przejściami (nie trasowaniem portalu): wersję czyta się raz,
// przy otwarciu strony, a archiwum ogląda się rzadko.

import { useEffect, useState } from "react";
import { Markdown } from "../../components/Markdown";
import ARCHIWUM from "../archiwum-prawne.json";
import { okruszki, usePozycjonowanie } from "../seo";
import type { DokumentPrawny, SekcjaPrawna } from "../tresc-prawna";
import { sciezka } from "../trasy";
import { NaglowekStrony, Odsylacz, Okruszki } from "../ui";

export type KodDokumentu = "regulamin" | "prywatnosc" | "cookies";

export interface WersjaArchiwalna {
  wersja: string;
  od: string;
  do: string;
}

interface DokumentArchiwalny extends WersjaArchiwalna {
  tytul: string;
  sekcje: SekcjaPrawna[];
}

/** Wcześniejsze wersje dokumentu z wykazu archiwum, od najnowszej. */
export function wczesniejszeWersje(kod: KodDokumentu): WersjaArchiwalna[] {
  return ARCHIWUM.wersje
    .filter((pozycja) => pozycja.dokumenty.includes(kod))
    .map(({ wersja, od, do: koniec }) => ({ wersja, od, do: koniec }));
}

export function adresArchiwum(kod: KodDokumentu, wersja: string): string {
  return `/prawne/${kod}-${wersja}.json`;
}

type Wczytanie = { stan: "wczytywanie" } | { stan: "gotowe"; dokument: DokumentArchiwalny } | { stan: "blad" };

function Rozdzialy({ sekcje }: { sekcje: SekcjaPrawna[] }) {
  return (
    <>
      <nav aria-label="Spis rozdziałów" className="mt-8 rounded-xl border border-line bg-raised p-5">
        <h2 className="text-sm font-semibold tracking-wide text-subtle uppercase">Spis rozdziałów</h2>
        <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {sekcje.map((sekcja) => (
            <li key={sekcja.id}>
              <a href={`#${sekcja.id}`} className="text-sm text-muted hover:text-fg">
                {sekcja.tytul}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 max-w-prose">
        {sekcje.map((sekcja) => (
          <section key={sekcja.id} aria-labelledby={sekcja.id} className="mt-10 first:mt-0 scroll-mt-24">
            <h2 id={sekcja.id} className="font-heading text-xl font-semibold text-fg sm:text-2xl">
              {sekcja.tytul}
            </h2>
            <div className="mt-4">
              <Markdown text={sekcja.tresc} />
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

export function StronaDokumentu({
  kod,
  dokument,
  adres,
  powiazane,
}: {
  kod: KodDokumentu;
  dokument: DokumentPrawny;
  /** Adres strony dokumentu w portalu, np. `/portal/regulamin`. */
  adres: string;
  powiazane: { adres: string; nazwa: string }[];
}) {
  const wersje = wczesniejszeWersje(kod);
  const [zadana] = useState(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("wersja"),
  );
  const archiwalna = wersje.find((pozycja) => pozycja.wersja === zadana);
  const [wczytanie, setWczytanie] = useState<Wczytanie>({ stan: "wczytywanie" });

  useEffect(() => {
    if (!archiwalna) return;
    let czynne = true;
    fetch(adresArchiwum(kod, archiwalna.wersja))
      .then((odpowiedz) => (odpowiedz.ok ? (odpowiedz.json() as Promise<DokumentArchiwalny>) : Promise.reject()))
      .then((wynik) => {
        if (czynne) setWczytanie({ stan: "gotowe", dokument: wynik });
      })
      .catch(() => {
        if (czynne) setWczytanie({ stan: "blad" });
      });
    return () => {
      czynne = false;
    };
  }, [kod, archiwalna]);

  usePozycjonowanie({
    tytul: archiwalna ? `${dokument.tytul} — wersja ${archiwalna.wersja} (archiwalna)` : dokument.tytul,
    opis: dokument.opis,
    sciezka: adres,
    // Wersja archiwalna nie ma być wynikiem wyszukiwania zamiast obowiązującej.
    noindex: Boolean(archiwalna),
    dane: okruszki([
      { nazwa: "Portal", sciezka: sciezka("glowna") },
      { nazwa: dokument.tytul, sciezka: adres },
    ]),
  });

  const sekcje = archiwalna ? (wczytanie.stan === "gotowe" ? wczytanie.dokument.sekcje : []) : dokument.sekcje;

  return (
    <div className="pt-8">
      <Okruszki
        pozycje={[
          { nazwa: "Portal", sciezka: sciezka("glowna") },
          { nazwa: dokument.tytul, sciezka: adres },
        ]}
      />
      <NaglowekStrony tytul={dokument.tytul} opis={dokument.opis}>
        <p className="text-sm text-subtle">
          {archiwalna
            ? `Wersja ${archiwalna.wersja} · obowiązywała od ${archiwalna.od} do ${archiwalna.do}`
            : `Wersja ${dokument.wersja} · obowiązuje od ${dokument.obowiazujeOd}`}
        </p>
      </NaglowekStrony>

      {archiwalna && (
        <div role="note" className="mt-6 max-w-prose rounded-xl border border-line bg-raised p-4 text-sm text-muted">
          To wersja archiwalna — ostatnie brzmienie wersji {archiwalna.wersja}. Obowiązuje wersja {dokument.wersja}{" "}
          od {dokument.obowiazujeOd}:{" "}
          <a href={adres} className="odsylacz-w-tekscie">
            przejdź do obowiązującej wersji
          </a>
          .
        </div>
      )}
      {archiwalna && wczytanie.stan === "wczytywanie" && (
        <p className="mt-8 text-sm text-muted" role="status">
          Wczytywanie wersji {archiwalna.wersja}…
        </p>
      )}
      {archiwalna && wczytanie.stan === "blad" && (
        <p className="mt-8 text-sm text-fg" role="alert">
          Nie udało się wczytać wersji {archiwalna.wersja}. Spróbuj ponownie za chwilę albo napisz do nas — wyślemy
          ją w wiadomości.
        </p>
      )}
      {sekcje.length > 0 && <Rozdzialy sekcje={sekcje} />}

      {wersje.length > 0 && (
        <nav aria-label="Wcześniejsze wersje" className="mt-12 border-t border-line pt-6">
          <h2 className="text-sm font-semibold text-fg">Wcześniejsze wersje</h2>
          <ul className="mt-3 grid gap-1.5 text-sm text-muted">
            {archiwalna && (
              <li>
                <a href={adres} className="odsylacz-w-tekscie">
                  Wersja {dokument.wersja}
                </a>{" "}
                — obowiązuje od {dokument.obowiazujeOd}
              </li>
            )}
            {wersje.map((pozycja) => (
              <li key={pozycja.wersja}>
                {pozycja.wersja === archiwalna?.wersja ? (
                  <span aria-current="page" className="font-medium text-fg">
                    Wersja {pozycja.wersja}
                  </span>
                ) : (
                  <a href={`${adres}?wersja=${pozycja.wersja}`} className="odsylacz-w-tekscie">
                    Wersja {pozycja.wersja}
                  </a>
                )}{" "}
                — obowiązywała od {pozycja.od} do {pozycja.do}
              </li>
            ))}
          </ul>
        </nav>
      )}

      <nav aria-label="Powiązane dokumenty" className="mt-12 border-t border-line pt-6">
        <h2 className="text-sm font-semibold text-fg">Powiązane dokumenty</h2>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {powiazane.map((pozycja) => (
            <li key={pozycja.adres}>
              <Odsylacz adres={pozycja.adres} className="text-sm text-accent hover:text-fg">
                {pozycja.nazwa}
              </Odsylacz>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
