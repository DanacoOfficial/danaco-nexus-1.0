// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/preview-file.tsx
// Responsibility:   Implements preview-file.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Wspólny podgląd plików dla czatu, Plików, Chmury, Kodu i Stron: HTML, obrazy, Markdown, tekst, JSON, PDF
// (oraz audio i wideo), z edycją tekstu i zapisem z kontrolą wersji.

import { useEffect, useMemo, useState } from "react";
import { DownloadIcon, CloseIcon } from "../icons";
import { EdytorPliku } from "./editor-file";
import { PodgladHtml } from "./preview-html";
import { PodgladJson } from "./preview-json";
import { PodgladMarkdown } from "./preview-markdown";
import { PodgladObrazu } from "./preview-image";
import { PodgladPdf } from "./preview-pdf";
import { PodgladTekstu } from "./preview-text";
import type { OpcjeKodu, TrescPliku } from "./types";
import { tekstZaznaczenia } from "./selection";
import { PrzelacznikSilnika } from "./switch-engine";
import { useSilnikKodu } from "./engine-code";
import {
  adapterZrodla,
  czyEdytowalny,
  dekodujTekst,
  komunikatBledu,
  LIMIT_TEKSTU,
  mimeDlaNazwy,
  rozpoznajTyp,
  type ZrodloPliku,
} from "./sources";
import { CEL_DOTYKU, CEL_DOTYKU_LISTY } from "./targets-touch";

export interface WlasciwosciPodgladu {
  zrodlo: ZrodloPliku;
  sciezka: string;
  nazwa: string;
  mime: string;
  /** Gdy podane, przycisk „Edytuj” wywołuje je zamiast przełączać podgląd w tryb zapisu (także dla obrazów PNG i JPEG). */
  naEdycje?: () => void;
  naZamknij?: () => void;
  /** Informuje hosta o niezapisanych zmianach (host może wtedy blokować przełączanie pliku). */
  naZmiany?: (zmieniony: boolean) => void;
  /** Dołączenie fragmentu różnic do rozmowy (podpina host, na przykład pole wiadomości). */
  naDolaczDoRozmowy?: (tekst: string, zrodlo: ZrodloPliku) => void;
}

type Stan =
  | { stan: "ladowanie" }
  | { stan: "blad"; komunikat: string }
  | { stan: "gotowe"; dane: ArrayBuffer | null; tresc: TrescPliku | null; adresHtml?: string; adresMedia?: string };

export function PodgladPliku({
  zrodlo,
  sciezka,
  nazwa,
  mime,
  naEdycje,
  naZamknij,
  naZmiany,
  naDolaczDoRozmowy,
}: WlasciwosciPodgladu) {
  const adapter = useMemo(() => adapterZrodla(zrodlo), [zrodlo.rodzaj, zrodlo.kontekst]); // eslint-disable-line react-hooks/exhaustive-deps
  const typ = useMemo(() => rozpoznajTyp(nazwa, mime), [nazwa, mime]);
  const mimeObrazu = mimeDlaNazwy(nazwa, mime);
  const [stan, ustawStan] = useState<Stan>({ stan: "ladowanie" });
  const [proba, ustawProbe] = useState(0);
  const [edycja, ustawEdycje] = useState(false);
  const [zmieniony, ustawZmieniony] = useState(false);
  const [pytanieZamkniecia, ustawPytanieZamkniecia] = useState(false);
  const [silnik, ustawSilnik] = useSilnikKodu();
  const [zawijanie, ustawZawijanie] = useState(true);

  useEffect(() => {
    const kontroler = new AbortController();
    ustawStan({ stan: "ladowanie" });
    ustawEdycje(false);
    ustawZmieniony(false);
    ustawPytanieZamkniecia(false);
    void (async () => {
      try {
        if (typ.rodzaj === "audio" || typ.rodzaj === "wideo" || typ.rodzaj === "inny") {
          // Szkic strony: adres z tokenem pobierany z serwera; inne źródła używają adresu synchronicznego.
          const adresMedia = adapter.adresBezposredni
            ? await adapter.adresBezposredni(sciezka, kontroler.signal).catch(() => undefined)
            : undefined;
          if (kontroler.signal.aborted) return;
          ustawStan({ stan: "gotowe", dane: null, tresc: null, adresMedia });
        } else if (typ.rodzaj === "obraz" || typ.rodzaj === "pdf") {
          const dane = await adapter.pobierz(sciezka, kontroler.signal);
          ustawStan({ stan: "gotowe", dane, tresc: null });
        } else {
          const { dane, obciety } = await adapter.pobierzFragment(sciezka, LIMIT_TEKSTU, kontroler.signal);
          const scisle = dekodujTekst(dane);
          const tekst = scisle ?? new TextDecoder("utf-8").decode(dane);
          // Dokument HTML z serwera (podpisany adres, CSP w nagłówku); bez niego – srcdoc z meta CSP.
          const adresHtml =
            typ.rodzaj === "html" && adapter.adresHtml
              ? await adapter.adresHtml(sciezka, kontroler.signal).catch(() => undefined)
              : undefined;
          if (kontroler.signal.aborted) return;
          ustawStan({ stan: "gotowe", dane, tresc: { tekst, utf8: scisle !== null && !obciety, obciety }, adresHtml });
        }
      } catch (blad) {
        if ((blad as { name?: string })?.name === "AbortError") return;
        ustawStan({ stan: "blad", komunikat: komunikatBledu(blad) });
      }
    })();
    return () => kontroler.abort();
  }, [adapter, sciezka, typ.rodzaj, proba]);

  useEffect(() => {
    naZmiany?.(zmieniony);
  }, [zmieniony]); // eslint-disable-line react-hooks/exhaustive-deps

  const tresc = stan.stan === "gotowe" ? stan.tresc : null;
  // Obraz PNG albo JPEG edytuje host (edytor obrazu) – przycisk jest, gdy host podał `naEdycje`.
  const obrazEdytowalny = typ.rodzaj === "obraz" && (/^image\/(png|jpeg)$/i.test(mime) || /\.(png|jpe?g)$/i.test(nazwa)) && naEdycje !== undefined;
  const mozeEdytowac =
    obrazEdytowalny ||
    (czyEdytowalny(typ.rodzaj) && (naEdycje !== undefined || (adapter.zapisz !== undefined && tresc?.utf8 === true)));
  const tekstowy = czyEdytowalny(typ.rodzaj);
  const opcje: OpcjeKodu = {
    silnik,
    zawijanie,
    naDolaczZaznaczenie: naDolaczDoRozmowy
      ? (zaznaczenie, jezyk) => naDolaczDoRozmowy(tekstZaznaczenia(nazwa, zaznaczenie, jezyk === "tekst" ? "" : jezyk), zrodlo)
      : undefined,
  };
  const adresMedia = stan.stan === "gotowe" ? stan.adresMedia : undefined;
  const hrefPobrania = adresMedia ?? adapter.adresPobrania(sciezka);

  const zamknij = () => {
    if (zmieniony) ustawPytanieZamkniecia(true);
    else naZamknij?.();
  };

  const przycisk = `rounded-md border border-line-control bg-raised px-2.5 py-1.5 text-xs font-medium text-fg hover:bg-hover ${CEL_DOTYKU}`;

  let tresciWidoku;
  if (stan.stan === "ladowanie") {
    tresciWidoku = (
      <p role="status" className="p-4 text-sm text-muted">
        Ładowanie pliku…
      </p>
    );
  } else if (stan.stan === "blad") {
    tresciWidoku = (
      <div role="alert" className="p-4 text-sm text-fg">
        <p>{stan.komunikat}</p>
        <button type="button" className={`${przycisk} mt-3`} onClick={() => ustawProbe((n) => n + 1)}>
          Spróbuj ponownie
        </button>
      </div>
    );
  } else if (edycja && stan.dane && tresc) {
    tresciWidoku = (
      <EdytorPliku
        zrodlo={zrodlo}
        sciezka={sciezka}
        nazwa={nazwa}
        jezyk={typ.jezyk}
        rodzaj={typ.rodzaj}
        dane={stan.dane}
        adapter={adapter}
        opcje={opcje}
        naZmiany={ustawZmieniony}
        naZakoncz={() => {
          ustawEdycje(false);
          ustawProbe((n) => n + 1);
        }}
        naDolaczDoRozmowy={naDolaczDoRozmowy}
      />
    );
  } else {
    switch (typ.rodzaj) {
      case "obraz":
        tresciWidoku = stan.dane && <PodgladObrazu dane={stan.dane} mime={mimeObrazu} nazwa={nazwa} />;
        break;
      case "pdf":
        tresciWidoku = stan.dane && <PodgladPdf dane={stan.dane} nazwa={nazwa} />;
        break;
      case "audio":
        tresciWidoku = (
          <div className="flex size-full items-center justify-center p-4">
            <audio src={adresMedia ?? adapter.adresSurowy(sciezka)} controls className="w-full max-w-md" aria-label={nazwa} />
          </div>
        );
        break;
      case "wideo":
        tresciWidoku = (
          <div className="flex size-full items-center justify-center bg-side p-2">
            <video src={adresMedia ?? adapter.adresSurowy(sciezka)} controls className="max-h-full max-w-full" aria-label={nazwa} />
          </div>
        );
        break;
      case "inny":
        tresciWidoku = (
          <div className="p-6 text-sm text-fg">
            <p>Dla tego typu pliku nie ma podglądu.</p>
            <a className={`${przycisk} mt-3 inline-block`} href={hrefPobrania} download={nazwa}>
              Pobierz plik
            </a>
          </div>
        );
        break;
      default:
        if (tresc) {
          const zawartosc =
            typ.rodzaj === "html" ? (
              <PodgladHtml tekst={tresc.tekst} nazwa={nazwa} adres={stan.adresHtml} opcje={opcje} />
            ) : typ.rodzaj === "markdown" ? (
              <PodgladMarkdown tekst={tresc.tekst} nazwa={nazwa} opcje={opcje} />
            ) : typ.rodzaj === "json" ? (
              <PodgladJson tekst={tresc.tekst} nazwa={nazwa} opcje={opcje} />
            ) : (
              <PodgladTekstu tekst={tresc.tekst} jezyk={typ.jezyk} nazwa={nazwa} opcje={opcje} />
            );
          tresciWidoku = (
            <div className="flex size-full min-h-0 flex-col">
              {tresc.obciety && (
                <p role="status" className="border-b border-line bg-warning-soft px-4 py-2 text-sm text-fg">
                  Plik jest większy niż 5 MB, więc pokazano tylko jego początek.{" "}
                  <a className="underline" href={hrefPobrania} download={nazwa}>
                    Pobierz cały plik
                  </a>
                </p>
              )}
              <div className="min-h-0 flex-1">{zawartosc}</div>
            </div>
          );
        }
    }
  }

  return (
    // Pasek łamie się według szerokości podglądu, nie okna: w wąskim panelu nazwa pliku ma własny wiersz.
    <section className="@container/podglad flex size-full min-h-0 flex-col bg-app" aria-label={`Podgląd pliku ${nazwa}`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <h2 className="min-w-0 basis-full truncate text-sm font-medium text-fg @2xl/podglad:basis-0 @2xl/podglad:flex-1" title={nazwa}>
          {nazwa}
          {zmieniony && <span className="ml-2 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium">zmieniony</span>}
        </h2>
        {tekstowy && !edycja && stan.stan === "gotowe" && (
          <>
            <button type="button" className={przycisk} aria-pressed={zawijanie} onClick={() => ustawZawijanie(!zawijanie)}>
              Zawijanie wierszy
            </button>
            <PrzelacznikSilnika silnik={silnik} naZmiane={ustawSilnik} bezOpisow className={`w-40 ${CEL_DOTYKU_LISTY}`} />
          </>
        )}
        {mozeEdytowac && !edycja && stan.stan === "gotowe" && (
          <button
            type="button"
            className={przycisk}
            onClick={() => {
              if (naEdycje) naEdycje();
              else ustawEdycje(true);
            }}
          >
            Edytuj
          </button>
        )}
        <a className={`icon-btn ${CEL_DOTYKU}`} href={hrefPobrania} download={nazwa} aria-label="Pobierz">
          <DownloadIcon />
        </a>
        {naZamknij && (
          <button type="button" className={`icon-btn ${CEL_DOTYKU}`} onClick={zamknij} aria-label="Zamknij">
            <CloseIcon />
          </button>
        )}
      </div>
      {pytanieZamkniecia && (
        <div role="alertdialog" aria-label="Niezapisane zmiany" className="flex flex-wrap items-center gap-2 border-b border-line bg-warning-soft px-4 py-2 text-sm text-fg">
          <span>Plik ma niezapisane zmiany – zamknięcie spowoduje ich utratę.</span>
          <button type="button" className={przycisk} onClick={() => naZamknij?.()}>
            Zamknij bez zapisywania
          </button>
          <button type="button" className={przycisk} onClick={() => ustawPytanieZamkniecia(false)}>
            Wróć do edycji
          </button>
        </div>
      )}
      <div className="min-h-0 flex-1">{tresciWidoku}</div>
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
