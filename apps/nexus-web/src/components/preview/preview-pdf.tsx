// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/preview-pdf.tsx
// Responsibility:   Implements preview-pdf.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd PDF na pdf.js (wszystkie urządzenia): strony, powiększenie, przewijanie, liczba stron.
// Biblioteka i proces roboczy ładowane na żądanie z własnych plików aplikacji (bez CDN).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CEL_DOTYKU } from "./targets-touch";

interface Strona {
  getViewport(opcje: { scale: number }): { width: number; height: number };
  render(opcje: { canvas: HTMLCanvasElement; viewport: unknown; transform?: number[] }): { promise: Promise<void>; cancel(): void };
}
interface Dokument {
  numPages: number;
  getPage(n: number): Promise<Strona>;
}
/** Zadanie ładowania pdf.js: tylko ono zamyka dokument i proces roboczy (dokument nie ma `destroy`). */
interface ZadanieLadowania {
  promise: Promise<unknown>;
  destroy(): Promise<void> | void;
}

type Biblioteka = typeof import("pdfjs-dist");
interface Wczytana {
  lib: Biblioteka;
  /** Konstruktor procesu roboczego; każdy dokument dostaje własny proces. */
  Proces: new () => Worker;
}
let biblioteka: Promise<Wczytana> | null = null;

function wczytajBiblioteke(): Promise<Wczytana> {
  biblioteka ??= (async () => {
    const [lib, proces] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?worker")]);
    return { lib, Proces: proces.default as unknown as new () => Worker };
  })().catch((blad) => {
    biblioteka = null;
    throw blad;
  });
  return biblioteka;
}

const MARGINES = 32;
const KROK = 1.25;

function StronaPdf({
  dokument,
  numer,
  skala,
  wymiary,
  naWidocznosc,
  rejestruj,
}: {
  dokument: Dokument;
  numer: number;
  skala: number;
  wymiary: { w: number; h: number };
  naWidocznosc: (numer: number, wspolczynnik: number) => void;
  rejestruj: (numer: number, element: HTMLElement | null) => void;
}) {
  const kontener = useRef<HTMLDivElement>(null);
  const plotno = useRef<HTMLCanvasElement>(null);
  const [widoczna, ustawWidoczna] = useState(typeof IntersectionObserver === "undefined");
  const [zmierzona, ustawZmierzona] = useState<{ skala: number; w: number; h: number } | null>(null);

  useEffect(() => {
    const el = kontener.current;
    rejestruj(numer, el);
    if (!el || typeof IntersectionObserver === "undefined") return () => rejestruj(numer, null);
    const obserwator = new IntersectionObserver(
      (wpisy) => {
        for (const wpis of wpisy) {
          ustawWidoczna(wpis.isIntersecting);
          naWidocznosc(numer, wpis.isIntersecting ? wpis.intersectionRatio : 0);
        }
      },
      { root: el.parentElement, rootMargin: "600px 0px", threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    obserwator.observe(el);
    return () => {
      obserwator.disconnect();
      rejestruj(numer, null);
    };
  }, [numer, naWidocznosc, rejestruj]);

  useEffect(() => {
    if (!widoczna) return;
    let zadanie: { promise: Promise<void>; cancel(): void } | null = null;
    let aktualny = true;
    void (async () => {
      try {
        const strona = await dokument.getPage(numer);
        if (!aktualny || !plotno.current) return;
        const gestosc = Math.min(globalThis.devicePixelRatio || 1, 2);
        const rozmiar = strona.getViewport({ scale: skala });
        const plotnoEl = plotno.current;
        plotnoEl.width = Math.floor(rozmiar.width * gestosc);
        plotnoEl.height = Math.floor(rozmiar.height * gestosc);
        ustawZmierzona({ skala, w: rozmiar.width, h: rozmiar.height });
        zadanie = strona.render({
          canvas: plotnoEl,
          viewport: strona.getViewport({ scale: skala * gestosc }),
        });
        await zadanie.promise;
      } catch {
        /* przerwane renderowanie (zmiana powiększenia) albo strona uszkodzona – zostaje pusta */
      }
    })();
    return () => {
      aktualny = false;
      zadanie?.cancel();
    };
  }, [widoczna, dokument, numer, skala]);

  // Strona o własnym rozmiarze skaluje się z powiększeniem także, gdy jeszcze nie odrysowano jej po zmianie.
  const wymiaryStrony = zmierzona
    ? { w: (zmierzona.w * skala) / zmierzona.skala, h: (zmierzona.h * skala) / zmierzona.skala }
    : wymiary;
  return (
    <div
      ref={kontener}
      data-strona={numer}
      className="mx-auto mb-3 bg-white shadow-soft"
      style={{ width: wymiaryStrony.w, height: wymiaryStrony.h }}
    >
      <canvas ref={plotno} role="img" aria-label={`Strona ${numer}`} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}

export function PodgladPdf({ dane, nazwa }: { dane: ArrayBuffer; nazwa: string }) {
  const [dokument, ustawDokument] = useState<Dokument | null>(null);
  const [blad, ustawBlad] = useState<string | null>(null);
  const [rozmiarPierwszej, ustawPierwsza] = useState<{ w: number; h: number } | null>(null);
  const [szerokosc, ustawSzerokosc] = useState(0);
  const [skalaReczna, ustawSkale] = useState<number | null>(null);
  const [biezaca, ustawBiezaca] = useState(1);
  const [pole, ustawPole] = useState("1");
  const przewijany = useRef<HTMLDivElement>(null);
  const elementy = useRef(new Map<number, HTMLElement>());
  const wspolczynniki = useRef(new Map<number, number>());

  useEffect(() => {
    let aktualny = true;
    let ladowanie: ZadanieLadowania | null = null;
    let proces: Worker | null = null;
    ustawDokument(null);
    ustawBlad(null);
    void (async () => {
      try {
        const { lib, Proces } = await wczytajBiblioteke();
        if (!aktualny) return;
        // Własny proces roboczy na dokument: wspólny port zamykany przez poprzednie zadanie odrzucał kolejne
        // otwarcie („PDFWorker.create – the worker is being destroyed”), np. przy ponownym zamontowaniu podglądu.
        proces = new Proces();
        lib.GlobalWorkerOptions.workerPort = proces;
        // Proces roboczy przejmuje bufor – oryginał zostaje do pobrania i zapisu.
        const zadanie: ZadanieLadowania = lib.getDocument({ data: new Uint8Array(dane.slice(0)) });
        ladowanie = zadanie;
        if (!aktualny) return void zadanie.destroy();
        const dok = (await zadanie.promise) as unknown as Dokument;
        if (!aktualny) return;
        const pierwsza = await dok.getPage(1);
        if (!aktualny) return;
        const wid = pierwsza.getViewport({ scale: 1 });
        ustawPierwsza({ w: wid.width, h: wid.height });
        ustawDokument(dok);
      } catch (blad) {
        if (!aktualny) return;
        const nazwaBledu = (blad as { name?: string })?.name;
        ustawBlad(
          nazwaBledu === "PasswordException"
            ? "Ten plik PDF jest chroniony hasłem, więc nie można go wyświetlić."
            : nazwaBledu === "InvalidPDFException"
              ? "Plik nie jest poprawnym dokumentem PDF."
              : "Nie udało się otworzyć pliku PDF.",
        );
      }
    })();
    return () => {
      aktualny = false;
      const zamykany = proces;
      void Promise.resolve(ladowanie?.destroy())
        .catch(() => undefined)
        .finally(() => zamykany?.terminate?.());
    };
  }, [dane]);

  useEffect(() => {
    const el = przewijany.current;
    if (!el) return;
    const zmierz = () => ustawSzerokosc(el.clientWidth);
    zmierz();
    if (typeof ResizeObserver === "undefined") return;
    const obserwator = new ResizeObserver(zmierz);
    obserwator.observe(el);
    return () => obserwator.disconnect();
  }, [dokument]);

  const skalaDopasowana = rozmiarPierwszej && szerokosc > 0 ? Math.max(0.2, (szerokosc - MARGINES) / rozmiarPierwszej.w) : 1;
  const skala = skalaReczna ?? skalaDopasowana;
  const wymiary = useMemo(
    () => (rozmiarPierwszej ? { w: rozmiarPierwszej.w * skala, h: rozmiarPierwszej.h * skala } : { w: 0, h: 0 }),
    [rozmiarPierwszej, skala],
  );

  const naWidocznosc = useCallback((numer: number, wspolczynnik: number) => {
    wspolczynniki.current.set(numer, wspolczynnik);
    let najlepsza = 0;
    let numerNajlepszej = 0;
    for (const [n, w] of wspolczynniki.current) {
      if (w > najlepsza) {
        najlepsza = w;
        numerNajlepszej = n;
      }
    }
    if (numerNajlepszej > 0) {
      ustawBiezaca(numerNajlepszej);
      ustawPole(String(numerNajlepszej));
    }
  }, []);

  const rejestruj = useCallback((numer: number, element: HTMLElement | null) => {
    if (element) elementy.current.set(numer, element);
    else elementy.current.delete(numer);
  }, []);

  const przejdz = (numer: number) => {
    if (!dokument) return;
    const n = Math.min(dokument.numPages, Math.max(1, Math.round(numer) || 1));
    elementy.current.get(n)?.scrollIntoView?.({ block: "start" });
    ustawBiezaca(n);
    ustawPole(String(n));
  };

  const zmienSkale = (czynnik: number) => ustawSkale(Math.min(6, Math.max(0.2, skala * czynnik)));
  const przycisk = `rounded-md border border-line-control bg-raised px-2.5 py-1.5 text-xs font-medium text-fg hover:bg-hover disabled:opacity-50 ${CEL_DOTYKU}`;

  if (blad)
    return (
      <p role="alert" className="p-4 text-sm text-fg">
        {blad}
      </p>
    );
  if (!dokument)
    return (
      <p role="status" className="p-4 text-sm text-muted">
        Ładowanie dokumentu PDF…
      </p>
    );

  return (
    <div className="flex size-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2" role="toolbar" aria-label="Sterowanie dokumentem PDF">
        <button type="button" className={przycisk} onClick={() => przejdz(biezaca - 1)} disabled={biezaca <= 1} aria-label="Poprzednia strona">
          ‹
        </button>
        <label className="flex items-center gap-1.5 text-xs text-muted">
          <span>Strona</span>
          <input
            type="number"
            min={1}
            max={dokument.numPages}
            value={pole}
            onChange={(event) => ustawPole(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && przejdz(Number(pole))}
            onBlur={() => przejdz(Number(pole))}
            className={`w-14 rounded-md border border-line-control bg-raised px-1.5 py-1 text-xs text-fg ${CEL_DOTYKU}`}
            aria-label="Numer strony"
          />
          <span aria-label={`z ${dokument.numPages}`}>z {dokument.numPages}</span>
        </label>
        <button type="button" className={przycisk} onClick={() => przejdz(biezaca + 1)} disabled={biezaca >= dokument.numPages} aria-label="Następna strona">
          ›
        </button>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden />
        <button type="button" className={przycisk} onClick={() => zmienSkale(1 / KROK)} aria-label="Pomniejsz">
          −
        </button>
        <span className="min-w-12 text-center text-xs text-muted" aria-live="polite">
          {Math.round(skala * (72 / 96) * 100)} %
        </span>
        <button type="button" className={przycisk} onClick={() => zmienSkale(KROK)} aria-label="Powiększ">
          +
        </button>
        <button type="button" className={przycisk} onClick={() => ustawSkale(null)} aria-pressed={skalaReczna === null}>
          Dopasuj do szerokości
        </button>
      </div>
      <div
        ref={przewijany}
        className="min-h-0 flex-1 overflow-auto bg-side p-4"
        tabIndex={0}
        role="region"
        aria-label={`Dokument PDF ${nazwa}, ${dokument.numPages} stron`}
      >
        {Array.from({ length: dokument.numPages }, (_, i) => (
          <StronaPdf
            key={i + 1}
            dokument={dokument}
            numer={i + 1}
            skala={skala}
            wymiary={wymiary}
            naWidocznosc={naWidocznosc}
            rejestruj={rejestruj}
          />
        ))}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
