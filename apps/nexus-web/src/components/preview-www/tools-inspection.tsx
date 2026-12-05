// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/tools-inspection.tsx
// Responsibility:   Implements tools-inspection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Zakładki inspekcji podglądu WWW: Elementy, Konsola, Sieć, Dostępność.
// Dane dostarcza ZrodloInspekcji: podgląd stron własnych (postMessage z ramki) albo przeglądarka na żywo (CDP).

import { useCallback, useEffect, useRef, useState } from "react";
import { Tabs } from "../../ui/tabs";
import type {
  DolaczenieDoRozmowy,
  NaruszenieDostepnosci,
  WezelDom,
  WpisKonsoli,
  WpisSieci,
  ZrodloInspekcji,
} from "./types";

type Zakladka = "elementy" | "konsola" | "siec" | "dostepnosc";

const LIMIT_WPISOW = 500;
const ETYKIETA_POZIOMU: Record<WpisKonsoli["poziom"], string> = {
  error: "Błąd",
  warn: "Ostrzeżenie",
  info: "Informacja",
  log: "Wpis",
  debug: "Debugowanie",
};
const ZNAK_POZIOMU: Record<WpisKonsoli["poziom"], string> = { error: "✖", warn: "⚠", info: "ℹ", log: "›", debug: "›" };
const KOLOR_POZIOMU: Record<WpisKonsoli["poziom"], string> = {
  error: "text-danger",
  warn: "text-warning",
  info: "text-info",
  log: "text-fg",
  debug: "text-muted",
};
const WAGA: Record<string, string> = {
  critical: "Krytyczne",
  serious: "Poważne",
  moderate: "Umiarkowane",
  minor: "Drobne",
};

export interface NarzedziaInspekcjiProps {
  zrodlo: ZrodloInspekcji;
  /** Dołącza treść do pola wiadomości rozmowy (podpina powłoka paneli). */
  naDolaczDoRozmowy?: (dane: DolaczenieDoRozmowy) => void;
  /** Czy dołączać zrzuty (wycinek elementu i „Zrzut ekranu do rozmowy”); domyślnie tak – obraz trafia do rozmowy jako plik. Wyłącza się tylko w hoście, który przyjmuje sam tekst. */
  zrzuty?: boolean;
  className?: string;
}

function opisAtrybutow(w: WezelDom): string {
  return Object.entries(w.atrybuty)
    .filter(([nazwa]) => nazwa === "id" || nazwa === "class")
    .map(([nazwa, wartosc]) => (nazwa === "id" ? `#${wartosc}` : `.${wartosc.trim().split(/\s+/).join(".")}`))
    .join("");
}

function Pudelko({ w }: { w: NonNullable<WezelDom["pudelko"]> }) {
  const wiersz = (nazwa: string, v: [number, number, number, number]) => (
    <tr>
      <th scope="row" className="pr-3 text-left font-normal text-muted">
        {nazwa}
      </th>
      <td>{v.join(" · ")}</td>
    </tr>
  );
  return (
    <table className="w-max text-xs" aria-label="Model pudełkowy">
      <tbody>
        <tr>
          <th scope="row" className="pr-3 text-left font-normal text-muted">
            Rozmiar
          </th>
          <td>
            {w.szerokosc} × {w.wysokosc} px
          </td>
        </tr>
        {wiersz("Margines", w.margines)}
        {wiersz("Ramka", w.ramka)}
        {wiersz("Wypełnienie", w.wypelnienie)}
      </tbody>
    </table>
  );
}

function Drzewo({ w, poziom, naWybor }: { w: WezelDom; poziom: number; naWybor: (selektor: string) => void }) {
  return (
    <ul className="m-0 list-none p-0" style={{ paddingInlineStart: poziom === 0 ? 0 : 14 }}>
      <li>
        <button
          type="button"
          className="block w-full truncate rounded px-1 text-left font-mono text-xs hover:bg-hover"
          onClick={() => naWybor(w.selektor)}
          title={w.selektor}
        >
          &lt;{w.znacznik}
          <span className="text-accent">{opisAtrybutow(w)}</span>&gt;
        </button>
        {w.dzieci?.map((d) => <Drzewo key={d.selektor} w={d} poziom={poziom + 1} naWybor={naWybor} />)}
      </li>
    </ul>
  );
}

const przyciskDrugorzedny =
  "rounded-lg border border-line-strong bg-raised px-3 py-1.5 text-sm text-fg hover:bg-hover disabled:opacity-50";
const przyciskGlowny =
  "rounded-lg bg-accent-fill px-3 py-1.5 text-sm text-on-accent hover:bg-accent-fill-hover disabled:opacity-50";

export function NarzedziaInspekcji({ zrodlo, naDolaczDoRozmowy, zrzuty = true, className = "" }: NarzedziaInspekcjiProps) {
  const [zakladka, setZakladka] = useState<Zakladka>("elementy");
  const [konsola, setKonsola] = useState<WpisKonsoli[]>([]);
  const [siec, setSiec] = useState<WpisSieci[]>([]);
  const [wezel, setWezel] = useState<WezelDom | null>(null);
  const [wskazywanie, setWskazywanie] = useState(false);
  const [naruszenia, setNaruszenia] = useState<NaruszenieDostepnosci[] | null>(null);
  const [audytTrwa, setAudytTrwa] = useState(false);
  const [blad, setBlad] = useState("");
  const [zajety, setZajety] = useState(false);
  const zrodloRef = useRef(zrodlo);
  zrodloRef.current = zrodlo;

  useEffect(
    () =>
      zrodlo.subskrybuj((z) => {
        if (z.rodzaj === "konsola") setKonsola((s) => [...s, z.wpis].slice(-LIMIT_WPISOW));
        else if (z.rodzaj === "siec") setSiec((s) => [...s, z.wpis].slice(-LIMIT_WPISOW));
        else if (z.rodzaj === "wskazano") {
          setWezel(z.wezel);
          setWskazywanie(false);
          setZakladka("elementy");
        } else if (z.rodzaj === "nawigacja") {
          // Nowy dokument: wpisy poprzedniej strony przestają być aktualne.
          setKonsola([]);
          setSiec([]);
          setWezel(null);
          setNaruszenia(null);
          setWskazywanie(false);
        }
      }),
    [zrodlo],
  );

  const przelaczWskazywanie = () => {
    if (wskazywanie) zrodlo.wylaczWskazywanie();
    else zrodlo.wlaczWskazywanie();
    setWskazywanie(!wskazywanie);
  };

  const wybierz = useCallback(async (selektor: string) => {
    try {
      const w = await zrodloRef.current.pobierzWezel(selektor);
      if (w) {
        setWezel(w);
        setZakladka("elementy");
      } else setBlad("Elementu nie ma już w dokumencie.");
    } catch (e) {
      setBlad(e instanceof Error ? e.message : "Nie udało się pobrać elementu.");
    }
  }, []);

  const uruchomAudyt = async () => {
    if (!zrodlo.dostepnosc) return;
    setAudytTrwa(true);
    setBlad("");
    try {
      setNaruszenia(await zrodlo.dostepnosc());
    } catch (e) {
      setBlad(e instanceof Error ? e.message : "Nie udało się sprawdzić dostępności.");
    } finally {
      setAudytTrwa(false);
    }
  };

  const popraw = async () => {
    if (!wezel || !naDolaczDoRozmowy) return;
    setZajety(true);
    setBlad("");
    let zrzut: Blob | undefined;
    try {
      if (zrzuty) zrzut = await zrodlo.zrzut(wezel.selektor);
    } catch {
      zrzut = undefined; // wycinek jest dodatkiem: selektor i HTML wystarczają do poprawki
    }
    try {
      naDolaczDoRozmowy({ opis: "Popraw ten element", selektor: wezel.selektor, html: wezel.outerHTML, zrzut });
    } finally {
      setZajety(false);
    }
  };

  const zrzutDoRozmowy = async () => {
    if (!naDolaczDoRozmowy) return;
    setZajety(true);
    setBlad("");
    try {
      naDolaczDoRozmowy({ opis: "Zrzut ekranu podglądu", zrzut: await zrodlo.zrzut() });
    } catch (e) {
      setBlad(e instanceof Error ? e.message : "Nie udało się wykonać zrzutu.");
    } finally {
      setZajety(false);
    }
  };

  const licznikKonsoli = konsola.filter((w) => w.poziom === "error" || w.poziom === "warn").length;

  return (
    <div className={`flex min-h-0 flex-col overflow-auto ${className}`} data-testid="narzedzia-inspekcji">
      {naDolaczDoRozmowy && zrzuty && (
        <div className="flex justify-end px-3 pt-2">
          <button type="button" className={przyciskDrugorzedny} onClick={zrzutDoRozmowy} disabled={zajety}>
            Zrzut ekranu do rozmowy
          </button>
        </div>
      )}
      {blad && (
        <p role="alert" className="mx-3 mt-2 rounded-lg border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger">
          {blad}
        </p>
      )}
      <Tabs
        className="min-h-0 px-3 pt-1"
        label="Narzędzia inspekcji"
        value={zakladka}
        onChange={setZakladka}
        items={[
          { value: "elementy", label: "Elementy" },
          { value: "konsola", label: "Konsola", count: licznikKonsoli },
          { value: "siec", label: "Sieć" },
          { value: "dostepnosc", label: "Dostępność", count: naruszenia?.length },
        ]}
      >
      <div className="pb-3 text-sm">
        {zakladka === "elementy" && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" className={przyciskDrugorzedny} aria-pressed={wskazywanie} onClick={przelaczWskazywanie}>
                {wskazywanie ? "Zakończ wskazywanie" : "Wskaż element"}
              </button>
              {wezel && naDolaczDoRozmowy && (
                <button type="button" className={przyciskGlowny} onClick={popraw} disabled={zajety}>
                  Popraw ten element z Nexusem
                </button>
              )}
            </div>
            {wezel ? (
              <>
                <p className="m-0 break-all font-mono text-xs text-muted" data-testid="selektor-elementu">
                  {wezel.selektor}
                </p>
                <div role="group" aria-label="Drzewo elementów">
                  <Drzewo w={wezel} poziom={0} naWybor={wybierz} />
                </div>
                {wezel.pudelko && <Pudelko w={wezel.pudelko} />}
                {wezel.style && (
                  <table className="w-max text-xs" aria-label="Style obliczone">
                    <tbody>
                      {Object.entries(wezel.style).map(([nazwa, wartosc]) => (
                        <tr key={nazwa}>
                          <th scope="row" className="pr-3 text-left font-normal text-muted">
                            {nazwa}
                          </th>
                          <td className="break-all">{wartosc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {wezel.outerHTML && (
                  <pre className="m-0 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-raised p-2 font-mono text-xs">
                    {wezel.outerHTML}
                  </pre>
                )}
              </>
            ) : (
              <p className="m-0 text-muted">Wskaż element na stronie, aby zobaczyć jego drzewo, style i kod.</p>
            )}
          </div>
        )}

        {zakladka === "konsola" && (
          <div className="flex flex-col gap-1">
            <div>
              <button type="button" className={przyciskDrugorzedny} onClick={() => setKonsola([])} disabled={konsola.length === 0}>
                Wyczyść
              </button>
            </div>
            {konsola.length === 0 && <p className="m-0 text-muted">Konsola strony jest pusta.</p>}
            <ul className="m-0 list-none p-0" aria-label="Wpisy konsoli">
              {konsola.map((w, i) => (
                <li key={i} className={`flex gap-2 border-b border-line/40 py-1 font-mono text-xs ${KOLOR_POZIOMU[w.poziom]}`}>
                  <span aria-label={ETYKIETA_POZIOMU[w.poziom]}>{ZNAK_POZIOMU[w.poziom]}</span>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{w.tekst}</span>
                  {w.zrodlo && (
                    <span className="shrink-0 text-muted">
                      {w.zrodlo}
                      {typeof w.wiersz === "number" ? `:${w.wiersz}` : ""}
                      {typeof w.kolumna === "number" ? `:${w.kolumna}` : ""}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {zakladka === "siec" && (
          <div className="flex flex-col gap-1">
            <div>
              <button type="button" className={przyciskDrugorzedny} onClick={() => setSiec([])} disabled={siec.length === 0}>
                Wyczyść
              </button>
            </div>
            {siec.length === 0 ? (
              <p className="m-0 text-muted">Strona nie wysłała jeszcze żądań.</p>
            ) : (
              <table className="w-full text-xs" aria-label="Żądania sieciowe">
                <thead>
                  <tr className="text-left text-muted">
                    <th scope="col">Metoda</th>
                    <th scope="col">Adres</th>
                    <th scope="col">Status</th>
                    <th scope="col">Czas</th>
                  </tr>
                </thead>
                <tbody>
                  {siec.map((w, i) => (
                    <tr key={i} className={w.status === 0 || w.status >= 400 ? "text-danger" : ""}>
                      <td>{w.metoda}</td>
                      <td className="max-w-[16rem] truncate" title={w.adres}>
                        {w.adres}
                      </td>
                      <td>{w.status === 0 ? "błąd" : w.status}</td>
                      <td>{w.czasMs} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {zakladka === "dostepnosc" && (
          <div className="flex flex-col gap-3">
            <div>
              <button type="button" className={przyciskGlowny} onClick={uruchomAudyt} disabled={audytTrwa || !zrodlo.dostepnosc}>
                {audytTrwa ? "Sprawdzanie…" : "Sprawdź dostępność"}
              </button>
            </div>
            {naruszenia === null && !audytTrwa && (
              <p className="m-0 text-muted">Sprawdzenie uruchamia silnik axe-core na bieżącej stronie.</p>
            )}
            {naruszenia?.length === 0 && <p className="m-0">Nie znaleziono naruszeń.</p>}
            <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="Naruszenia dostępności">
              {naruszenia?.map((n) => (
                <li key={n.id} className="rounded-lg border border-line p-2">
                  <p className="m-0 font-medium">
                    {n.pomoc} <span className="text-muted">({n.waznosc ? (WAGA[n.waznosc] ?? n.waznosc) : "brak wagi"})</span>
                  </p>
                  <p className="m-0 text-xs text-muted">{n.opis}</p>
                  <ul className="m-0 mt-1 list-none p-0">
                    {n.wezly.map((w, i) => (
                      <li key={i}>
                        <button
                          type="button"
                          className="max-w-full truncate rounded px-1 text-left font-mono text-xs text-accent hover:bg-hover"
                          onClick={() => wybierz(w.selektor)}
                          title="Pokaż element"
                        >
                          {w.selektor}
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      </Tabs>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
