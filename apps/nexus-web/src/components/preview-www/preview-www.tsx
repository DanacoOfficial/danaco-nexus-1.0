// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/preview-www.tsx
// Responsibility:   Implements preview-www.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Podgląd WWW: strona w ramce izolowanej (sandbox bez allow-same-origin, pochodzenie „null”)
// z paskiem adresu, historią, szerokościami urządzeń i narzędziami inspekcji pod spodem.
// Źródła: szkic strony (adres z serwera podglądu), plik HTML projektu Kodu (adres z serwera podglądu)
// oraz wynik HTML rozmowy (srcdoc z polityką treści w znaczniku meta).

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { RefreshIcon } from "../icons";
import { dokumentZNarzedziami, utworzKanalRamki, type ZrodloRamki } from "./channel-frames";
import { NarzedziaInspekcji } from "./tools-inspection";
import type { DolaczenieDoRozmowy } from "./types";

type Urzadzenie = "komputer" | "tablet" | "telefon" | "wlasna";

const SZEROKOSCI: Record<Exclude<Urzadzenie, "wlasna">, number | null> = { komputer: null, tablet: 820, telefon: 390 };
const ETYKIETY: Record<Urzadzenie, string> = { komputer: "Komputer", tablet: "Tablet", telefon: "Telefon", wlasna: "Własna" };
const MIN_SZEROKOSC = 240;
const MAX_SZEROKOSC = 2560;

export interface PodgladWwwProps {
  /** Tytuł ramki (dla czytników ekranu). */
  tytul: string;
  /** Adres główny serwera podglądu zakończony ukośnikiem, na przykład /api/pages/x/preview/TOKEN/. */
  korzen?: string;
  /** Ścieżka początkowa w obrębie korzenia. */
  sciezka?: string;
  /** Dokument HTML zamiast adresu (wynik rozmowy). */
  srcdoc?: string;
  naDolaczDoRozmowy?: (dane: DolaczenieDoRozmowy) => void;
  /** Szerokość na starcie; dalej zmienia ją przełącznik w pasku. */
  urzadzenie?: Exclude<Urzadzenie, "wlasna">;
  /** Przekazywane do narzędzi inspekcji: false, gdy rozmowa przyjmuje sam tekst. */
  zrzuty?: boolean;
  className?: string;
}

/** Ścieżka względna w obrębie korzenia albo null, gdy adres wychodzi poza projekt. */
export function sciezkaWKorzeniu(wejscie: string, korzen: string, origin = window.location.origin): string | null {
  let tekst = wejscie.trim();
  if (tekst.startsWith(origin + korzen)) tekst = tekst.slice((origin + korzen).length);
  else if (tekst.startsWith(korzen)) tekst = tekst.slice(korzen.length);
  if (tekst.startsWith("//")) return null;
  tekst = tekst.replace(/^\/+/, "");
  if (/^[a-z][a-z0-9+.-]*:/i.test(tekst) || tekst.includes("\\")) return null;
  const [czesc = ""] = tekst.split(/[?#]/, 1);
  if (czesc.split("/").some((segment) => segment === "..")) return null;
  return tekst;
}

function zNarzedziami(korzen: string, sciezka: string): string {
  const [baza = "", hash = ""] = sciezka.split("#");
  const [sciezkaBezZapytania = "", zapytanie = ""] = baza.split("?");
  const parametry = new URLSearchParams(zapytanie);
  parametry.set("narzedzia", "1");
  return `${korzen}${sciezkaBezZapytania}?${parametry.toString()}${hash ? `#${hash}` : ""}`;
}

export function PodgladWww({ tytul, korzen, sciezka = "index.html", srcdoc, naDolaczDoRozmowy, urzadzenie: urzadzenieStartowe = "komputer", zrzuty = true, className = "" }: PodgladWwwProps) {
  const ramkaRef = useRef<HTMLIFrameElement>(null);
  const [kanal, setKanal] = useState<ZrodloRamki | null>(null);
  const [historia, setHistoria] = useState<string[]>([sciezka]);
  const [indeks, setIndeks] = useState(0);
  const [srcRamki, setSrcRamki] = useState(sciezka);
  const [klucz, setKlucz] = useState(0);
  const [wpis, setWpis] = useState(sciezka);
  const [blad, setBlad] = useState("");
  const [urzadzenie, setUrzadzenie] = useState<Urzadzenie>(urzadzenieStartowe);
  const [wlasna, setWlasna] = useState(600);
  const [narzedzia, setNarzedzia] = useState(true);
  const trybAdresu = srcdoc === undefined && korzen !== undefined;

  useEffect(() => {
    const k = utworzKanalRamki(() => ramkaRef.current);
    setKanal(k);
    return () => k.zamknij();
  }, []);

  const historiaRef = useRef({ historia, indeks });
  historiaRef.current = { historia, indeks };

  // Przejście zainicjowane w samej ramce (odsyłacz): dopisujemy do historii bez ponownego ładowania.
  useEffect(() => {
    if (!kanal || !trybAdresu || korzen === undefined) return;
    return kanal.subskrybuj((z) => {
      if (z.rodzaj !== "nawigacja") return;
      let adres: URL;
      try {
        adres = new URL(z.adres);
      } catch {
        return;
      }
      if (adres.origin !== window.location.origin || !adres.pathname.startsWith(korzen)) return;
      adres.searchParams.delete("narzedzia");
      const zapytanie = adres.searchParams.toString();
      const wzgledna = adres.pathname.slice(korzen.length) + (zapytanie ? `?${zapytanie}` : "") + adres.hash;
      const { historia: h, indeks: i } = historiaRef.current;
      if (h[i] === wzgledna) return;
      setHistoria([...h.slice(0, i + 1), wzgledna]);
      setIndeks(i + 1);
      setWpis(wzgledna);
    });
  }, [kanal, korzen, trybAdresu]);

  const przejdz = useCallback((nowyIndeks: number, nowaHistoria: string[]) => {
    const cel = nowaHistoria[nowyIndeks] ?? "";
    setHistoria(nowaHistoria);
    setIndeks(nowyIndeks);
    setWpis(cel);
    setSrcRamki(cel);
    setKlucz((k) => k + 1);
  }, []);

  const wyslijAdres = (zdarzenie: FormEvent) => {
    zdarzenie.preventDefault();
    if (korzen === undefined) return;
    const cel = sciezkaWKorzeniu(wpis, korzen);
    if (cel === null) {
      setBlad("Adres musi leżeć w obrębie tej strony lub projektu.");
      return;
    }
    setBlad("");
    przejdz(indeks + 1, [...historia.slice(0, indeks + 1), cel || "index.html"]);
  };

  const szerokosc = urzadzenie === "wlasna" ? wlasna : SZEROKOSCI[urzadzenie];
  const adresRamki = useMemo(
    () => (trybAdresu && korzen !== undefined ? zNarzedziami(korzen, srcRamki) : undefined),
    [trybAdresu, korzen, srcRamki],
  );
  const dokument = useMemo(
    () => (srcdoc !== undefined ? dokumentZNarzedziami(srcdoc, window.location.origin) : undefined),
    [srcdoc],
  );

  const przyciskIkony = "icon-btn";

  return (
    <div className={`flex h-full min-h-0 flex-col bg-side ${className}`} data-testid="preview-www">
      <div className="flex flex-wrap items-center gap-2 border-b border-line/60 px-3 py-2">
        <button
          type="button"
          className={przyciskIkony}
          aria-label="Wstecz"
          disabled={!trybAdresu || indeks === 0}
          onClick={() => przejdz(indeks - 1, historia)}
        >
          <span aria-hidden="true">◀</span>
        </button>
        <button
          type="button"
          className={przyciskIkony}
          aria-label="Dalej"
          disabled={!trybAdresu || indeks >= historia.length - 1}
          onClick={() => przejdz(indeks + 1, historia)}
        >
          <span aria-hidden="true">▶</span>
        </button>
        <button
          type="button"
          className={przyciskIkony}
          aria-label="Odśwież"
          onClick={() => {
            // Bieżąca strona to wpis historii (także po kliknięciu odsyłacza w ramce), nie ostatni wpisany adres.
            setSrcRamki(historia[indeks] ?? srcRamki);
            setKlucz((k) => k + 1);
          }}
        >
          <RefreshIcon size={18} />
        </button>
        <form className="min-w-[10rem] flex-1" onSubmit={wyslijAdres}>
          <input
            type="text"
            className="w-full rounded-lg border border-line bg-app px-3 py-1.5 font-mono text-sm"
            aria-label="Adres w obrębie projektu"
            value={trybAdresu ? wpis : tytul}
            readOnly={!trybAdresu}
            onChange={(zdarzenie) => setWpis(zdarzenie.target.value)}
            spellCheck={false}
          />
        </form>
        <div role="radiogroup" aria-label="Szerokość podglądu" className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-raised/60 p-1">
          {(["komputer", "tablet", "telefon"] as const).map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={urzadzenie === u}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                urzadzenie === u ? "bg-app font-medium text-fg shadow-sm" : "text-muted hover:text-fg"
              }`}
              onClick={() => setUrzadzenie(u)}
            >
              {ETYKIETY[u]}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1 text-sm text-muted">
          <span aria-hidden="true">Szerokość własna</span>
          <input
            type="number"
            aria-label="Szerokość własna"
            className="w-20 rounded-lg border border-line bg-app px-2 py-1.5 text-fg"
            min={MIN_SZEROKOSC}
            max={MAX_SZEROKOSC}
            value={wlasna}
            onChange={(zdarzenie) => {
              const liczba = Number(zdarzenie.target.value);
              setWlasna(Number.isFinite(liczba) ? Math.min(MAX_SZEROKOSC, Math.max(0, liczba)) : wlasna);
              setUrzadzenie("wlasna");
            }}
          />
          px
        </label>
        <button type="button" className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-hover hover:text-fg" aria-expanded={narzedzia} onClick={() => setNarzedzia(!narzedzia)}>
          Narzędzia
        </button>
      </div>
      {blad && (
        <p role="alert" className="m-0 px-3 py-1 text-sm text-danger">
          {blad}
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <div
          className="mx-auto h-full overflow-hidden rounded-xl border border-line bg-white shadow-sm transition-[width]"
          style={{ width: szerokosc ? `${Math.max(MIN_SZEROKOSC, szerokosc)}px` : "100%", maxWidth: "100%" }}
        >
          <iframe
            key={klucz}
            ref={ramkaRef}
            title={tytul}
            src={adresRamki}
            srcDoc={dokument}
            sandbox="allow-scripts allow-forms"
            referrerPolicy="no-referrer"
            className="h-full w-full border-0"
          />
        </div>
      </div>
      {narzedzia && kanal && (
        <div className="h-[40%] min-h-[14rem] border-t border-line/60 bg-app">
          <NarzedziaInspekcji zrodlo={kanal} naDolaczDoRozmowy={naDolaczDoRozmowy} zrzuty={zrzuty} className="h-full" />
        </div>
      )}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
