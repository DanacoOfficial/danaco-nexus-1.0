// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/editor-file.tsx
// Responsibility:   Implements editor-file.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Edytor pliku tekstowego z zapisem: Ctrl+S, znacznik „zmieniony”, ostrzeżenie przed utratą zmian,
// zapis z kontrolą wersji (If-Match: SHA-256 wczytanych bajtów), konflikt 412 → widok różnic.

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { DokumentMarkdown } from "./preview-markdown";
import { RamkaHtml } from "./preview-html";
import { dokumentZCsp } from "./preview-html";
import { analizujJson } from "./json";
import { maZnacznikiKonfliktu, scalZeZnacznikami, znormalizujKoniecWiersza } from "./differences";
import type { OpcjeKodu } from "./types";
import { PrzelacznikSilnika } from "./switch-engine";
import { zapamietajSilnik } from "./engine-code";
import { WidokKodu } from "./view-code";
import { WidokRoznic } from "./view-diff";
import {
  adapterZrodla,
  dekodujTekst,
  KonfliktWersji,
  kodujTekst,
  komunikatBledu,
  sha256Hex,
  ZajetyProjekt,
  type AdapterZrodla,
  type JezykKodu,
  type RodzajPodgladu,
  type ZrodloPliku,
} from "./sources";
import { CEL_DOTYKU, CEL_DOTYKU_LISTY } from "./targets-touch";

export interface WlasciwosciEdytora {
  zrodlo: ZrodloPliku;
  sciezka: string;
  nazwa: string;
  jezyk: JezykKodu;
  rodzaj: RodzajPodgladu;
  /** Bajty pliku wczytane do edycji – z nich liczony jest skrót do If-Match. */
  dane: ArrayBuffer;
  /** Domyślnie adapter źródła; podmiana służy testom i osadzeniom z własnym zapisem. */
  adapter?: AdapterZrodla;
  opcje: OpcjeKodu;
  /** Wyjście z edycji (po odrzuceniu albo zapisaniu zmian). */
  naZakoncz?: () => void;
  /** Informuje hosta, czy są niezapisane zmiany (host może blokować przełączanie). */
  naZmiany?: (zmieniony: boolean) => void;
  naZapisano?: (tekst: string) => void;
  naDolaczDoRozmowy?: (tekst: string, zrodlo: ZrodloPliku) => void;
}

type Eol = "\n" | "\r\n";
interface Baza {
  tekst: string;
  eol: Eol;
  sha256: string;
}
interface Konflikt {
  wersjaSerwera: string;
  sha256: string;
}

/** Zakończenia wierszy pliku: jednolite LF albo CRLF; mieszane zostawiają plik do odczytu. */
function rozpoznajEol(tekst: string): Eol | "mieszane" {
  const crlf = (tekst.match(/\r\n/g) ?? []).length;
  const lf = (tekst.match(/\n/g) ?? []).length;
  const cr = (tekst.match(/\r/g) ?? []).length;
  if (cr > crlf) return "mieszane";
  if (crlf === 0) return "\n";
  return crlf === lf ? "\r\n" : "mieszane";
}

const doEol = (tekst: string, eol: Eol) => (eol === "\r\n" ? tekst.replace(/\n/g, "\r\n") : tekst);

export function EdytorPliku({
  zrodlo,
  sciezka,
  nazwa,
  jezyk,
  rodzaj,
  dane,
  adapter,
  opcje,
  naZakoncz,
  naZmiany,
  naZapisano,
  naDolaczDoRozmowy,
}: WlasciwosciEdytora) {
  const uzywany = useMemo(() => adapter ?? adapterZrodla(zrodlo), [adapter, zrodlo]);
  const [baza, ustawBaze] = useState<Baza | null>(null);
  const [tekst, ustawTekst] = useState("");
  const [problem, ustawProblem] = useState<string | null>(null);
  const [zapisywanie, ustawZapisywanie] = useState(false);
  const [komunikat, ustawKomunikat] = useState<{ rodzaj: "blad" | "info"; tekst: string } | null>(null);
  const [konflikt, ustawKonflikt] = useState<Konflikt | null>(null);
  const [pytanieJson, ustawPytanieJson] = useState(false);
  const [pytanieZakonczenia, ustawPytanieZakonczenia] = useState(false);
  const [scalanie, ustawScalanie] = useState(false);
  const [podglad, ustawPodglad] = useState(false);
  // Numer wersji treści narzuconej edytorowi z zewnątrz (wersja serwera, scalenie).
  const [rewizja, ustawRewizje] = useState(0);
  const eolRef = useRef<Eol>("\n");
  const tekstRef = useRef(tekst);
  tekstRef.current = tekst;
  const bazaRef = useRef(baza);
  bazaRef.current = baza;
  const konfliktRef = useRef(konflikt);
  konfliktRef.current = konflikt;

  // Przygotowanie: dekodowanie UTF-8, zakończenia wierszy, skrót SHA-256 wczytanych bajtów.
  useEffect(() => {
    let aktualny = true;
    ustawBaze(null);
    ustawProblem(null);
    ustawKomunikat(null);
    ustawKonflikt(null);
    void (async () => {
      const zdekodowany = dekodujTekst(dane);
      if (zdekodowany === null) return void (aktualny && ustawProblem("Plik nie jest zapisany w UTF-8, więc nie można go tu edytować."));
      const eol = rozpoznajEol(zdekodowany);
      if (eol === "mieszane")
        return void (aktualny && ustawProblem("Plik ma mieszane zakończenia wierszy, więc edycja mogłaby go uszkodzić."));
      try {
        const sha = await sha256Hex(dane);
        if (!aktualny) return;
        eolRef.current = eol;
        const znormalizowany = znormalizujKoniecWiersza(zdekodowany);
        ustawBaze({ tekst: znormalizowany, eol, sha256: sha });
        ustawTekst(znormalizowany);
      } catch (blad) {
        if (aktualny) ustawProblem(blad instanceof Error ? blad.message : "Nie udało się przygotować pliku do edycji.");
      }
    })();
    return () => {
      aktualny = false;
    };
  }, [dane]);

  const zmieniony = baza !== null && tekst !== baza.tekst;

  const naZmianyRef = useRef(naZmiany);
  naZmianyRef.current = naZmiany;
  useEffect(() => {
    naZmianyRef.current?.(zmieniony);
  }, [zmieniony]);
  useEffect(() => () => naZmianyRef.current?.(false), []);

  // Zamknięcie karty lub odświeżenie z niezapisanymi zmianami.
  useEffect(() => {
    if (!zmieniony) return;
    const przed = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", przed);
    return () => window.removeEventListener("beforeunload", przed);
  }, [zmieniony]);

  const opoznionyTekst = useDeferredValue(tekst);
  const wynikJson = useMemo(() => (rodzaj === "json" ? analizujJson(opoznionyTekst) : null), [rodzaj, opoznionyTekst]);

  // Zapis właściwy: `sha` to wersja, względem której nadpisujemy (przy konflikcie – wersja serwera).
  const wyslij = useCallback(
    async (sha: string): Promise<boolean> => {
      if (!uzywany.zapisz) {
        ustawKomunikat({ rodzaj: "blad", tekst: "Ten plik jest tylko do odczytu." });
        return false;
      }
      const zapisywany = tekstRef.current;
      ustawZapisywanie(true);
      ustawKomunikat(null);
      try {
        const wynik = await uzywany.zapisz(sciezka, doEol(zapisywany, eolRef.current), sha);
        ustawBaze({ tekst: zapisywany, eol: eolRef.current, sha256: wynik.sha256 });
        ustawKonflikt(null);
        ustawPytanieJson(false);
        ustawKomunikat({ rodzaj: "info", tekst: "Zapisano zmiany." });
        naZapisano?.(zapisywany);
        return true;
      } catch (blad) {
        if (blad instanceof KonfliktWersji) {
          const serwer = blad.wersjaSerwera;
          const skrot = blad.sha256 || (await sha256Hex(kodujTekst(serwer)));
          ustawKonflikt({ wersjaSerwera: znormalizujKoniecWiersza(serwer), sha256: skrot });
        } else if (blad instanceof ZajetyProjekt) {
          ustawKomunikat({ rodzaj: "blad", tekst: "W projekcie trwa praca agenta – zapis po jej zakończeniu." });
        } else {
          ustawKomunikat({ rodzaj: "blad", tekst: komunikatBledu(blad) });
        }
        return false;
      } finally {
        ustawZapisywanie(false);
      }
    },
    [uzywany, sciezka, naZapisano],
  );

  const zapisz = useCallback(
    async (pomijajWalidacje = false): Promise<boolean> => {
      const b = bazaRef.current;
      // Przy konflikcie zapis idzie wyłącznie przez wybór w widoku różnic.
      if (!b || zapisywanie || konfliktRef.current) return false;
      if (scalanie && maZnacznikiKonfliktu(tekstRef.current)) {
        ustawKomunikat({ rodzaj: "blad", tekst: "W tekście zostały znaczniki konfliktu. Usuń je przed zapisem." });
        return false;
      }
      if (rodzaj === "json" && !pomijajWalidacje) {
        const wynik = analizujJson(tekstRef.current);
        if (!wynik.ok) {
          ustawPytanieJson(true);
          return false;
        }
      }
      return wyslij(b.sha256);
    },
    [rodzaj, wyslij, zapisywanie, scalanie],
  );

  const naKlawisz = (event: KeyboardEvent<HTMLElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      void zapisz();
    }
  };

  const zakoncz = () => {
    if (zmieniony) ustawPytanieZakonczenia(true);
    else naZakoncz?.();
  };

  const przycisk = `rounded-md border border-line-control bg-raised px-3 py-1.5 text-sm font-medium text-fg hover:bg-hover disabled:opacity-50 ${CEL_DOTYKU}`;
  const przyciskGlowny = `rounded-md bg-accent-fill px-3 py-1.5 text-sm font-medium text-on-accent hover:bg-accent-fill-hover disabled:opacity-50 ${CEL_DOTYKU}`;
  const mozeMiecPodglad = rodzaj === "html" || rodzaj === "markdown";

  if (problem)
    return (
      <div role="alert" className="p-4 text-sm text-fg">
        {problem}
        {naZakoncz && (
          <div className="mt-3">
            <button type="button" className={przycisk} onClick={naZakoncz}>
              Wróć do podglądu
            </button>
          </div>
        )}
      </div>
    );
  if (!baza)
    return (
      <p role="status" className="p-4 text-sm text-muted">
        Przygotowanie pliku do edycji…
      </p>
    );

  return (
    <div className="flex size-full min-h-0 flex-col" onKeyDown={naKlawisz}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2" role="toolbar" aria-label="Edycja pliku">
        <button type="button" className={przyciskGlowny} onClick={() => void zapisz()} disabled={!zmieniony || zapisywanie || konflikt !== null}>
          {zapisywanie ? "Zapisywanie…" : "Zapisz"}
        </button>
        <span className="text-xs text-muted" aria-hidden>
          Ctrl+S
        </span>
        {zmieniony && (
          <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-fg" data-testid="znacznik-zmian">
            zmieniony
          </span>
        )}
        {mozeMiecPodglad && (
          <button type="button" className={przycisk} aria-pressed={podglad} onClick={() => ustawPodglad(!podglad)}>
            Podgląd na żywo
          </button>
        )}
        <PrzelacznikSilnika silnik={opcje.silnik} naZmiane={zapamietajSilnik} bezOpisow className={`w-40 ${CEL_DOTYKU_LISTY}`} />
        <button type="button" className={przycisk} onClick={zakoncz}>
          Zakończ edycję
        </button>
        <span role="status" className="text-sm text-muted" aria-live="polite">
          {komunikat?.rodzaj === "info" && !zmieniony ? komunikat.tekst : ""}
        </span>
      </div>

      {komunikat?.rodzaj === "blad" && (
        <p role="alert" className="border-b border-line bg-danger-soft px-4 py-2 text-sm text-fg">
          {komunikat.tekst}
        </p>
      )}
      {rodzaj === "json" && wynikJson && !wynikJson.ok && (
        <p className="border-b border-line bg-warning-soft px-4 py-2 text-sm text-fg">
          Błąd składni JSON w wierszu {wynikJson.wiersz}, kolumnie {wynikJson.kolumna}. {wynikJson.komunikat}
        </p>
      )}
      {pytanieJson && (
        <div role="alertdialog" aria-label="Zapis pliku z błędem składni" className="flex flex-wrap items-center gap-2 border-b border-line bg-danger-soft px-4 py-2 text-sm text-fg">
          <span>Plik JSON zawiera błąd składni. Zapis mógłby go uszkodzić.</span>
          <button type="button" className={przycisk} onClick={() => void zapisz(true)} disabled={zapisywanie}>
            Zapisz mimo błędu
          </button>
          <button type="button" className={przycisk} onClick={() => ustawPytanieJson(false)}>
            Wróć do edycji
          </button>
        </div>
      )}
      {pytanieZakonczenia && (
        <div role="alertdialog" aria-label="Niezapisane zmiany" className="flex flex-wrap items-center gap-2 border-b border-line bg-warning-soft px-4 py-2 text-sm text-fg">
          <span>Plik ma niezapisane zmiany.</span>
          <button
            type="button"
            className={przyciskGlowny}
            disabled={zapisywanie}
            onClick={async () => {
              if (await zapisz()) naZakoncz?.();
              ustawPytanieZakonczenia(false);
            }}
          >
            Zapisz i zakończ
          </button>
          <button type="button" className={przycisk} onClick={() => naZakoncz?.()}>
            Odrzuć zmiany
          </button>
          <button type="button" className={przycisk} onClick={() => ustawPytanieZakonczenia(false)}>
            Wróć do edycji
          </button>
        </div>
      )}

      {konflikt && (
        <div className="min-h-0 flex-1">
          <WidokRoznic
            tytul="Plik zmieniono na serwerze"
            sciezka={sciezka}
            zrodlo={zrodlo}
            wersjaSerwera={konflikt.wersjaSerwera}
            wersjaMoja={tekst}
            zapisywanie={zapisywanie}
            komunikat="Od chwili wczytania plik został zmieniony na serwerze. Wybierz, którą wersję zachować."
            naDolaczDoRozmowy={naDolaczDoRozmowy}
            naZachowajMoja={() => void wyslij(konflikt.sha256)}
            naWezSerwerowa={() => {
              ustawBaze({ tekst: konflikt.wersjaSerwera, eol: eolRef.current, sha256: konflikt.sha256 });
              ustawTekst(konflikt.wersjaSerwera);
              ustawRewizje((n) => n + 1);
              ustawKonflikt(null);
              ustawKomunikat({ rodzaj: "info", tekst: "Wczytano wersję z serwera." });
            }}
            naScal={() => {
              ustawBaze({ tekst: konflikt.wersjaSerwera, eol: eolRef.current, sha256: konflikt.sha256 });
              ustawTekst(scalZeZnacznikami(konflikt.wersjaSerwera, tekst));
              ustawRewizje((n) => n + 1);
              ustawScalanie(true);
              ustawKonflikt(null);
            }}
            naWroc={() => ustawKonflikt(null)}
          />
        </div>
      )}

      <div className={`min-h-0 flex-1 ${konflikt ? "hidden" : podglad && mozeMiecPodglad ? "grid grid-rows-2 md:grid-cols-2 md:grid-rows-1" : "grid grid-rows-1"}`}>
        <div className="min-h-0 overflow-hidden border-line md:border-r">
          <WidokKodu
            wartosc={tekst}
            rewizja={rewizja}
            jezyk={jezyk}
            tylkoOdczyt={false}
            zawijanie={opcje.zawijanie}
            silnik={opcje.silnik}
            naDolaczZaznaczenie={opcje.naDolaczZaznaczenie && ((zaznaczenie) => opcje.naDolaczZaznaczenie?.(zaznaczenie, jezyk))}
            etykieta={`Edycja pliku ${nazwa}`}
            naZmiane={(nowy) => {
              // Odczyt synchroniczny: Ctrl+S tuż po pisaniu zapisuje najnowszy tekst, nie ten sprzed renderu.
              tekstRef.current = nowy;
              ustawTekst(nowy);
              ustawKomunikat(null);
              if (scalanie && !maZnacznikiKonfliktu(nowy)) ustawScalanie(false);
            }}
          />
        </div>
        {podglad && mozeMiecPodglad && !konflikt && (
          <div className="min-h-0">
            {rodzaj === "markdown" ? (
              <DokumentMarkdown tekst={opoznionyTekst} />
            ) : (
              <RamkaHtml tytul={`Podgląd strony ${nazwa}`} srcDoc={dokumentZCsp(opoznionyTekst)} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
