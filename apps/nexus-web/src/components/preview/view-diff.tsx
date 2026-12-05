// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/view-diff.tsx
// Responsibility:   Implements view-diff.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Widok różnic „Twoja wersja / wersja na serwerze”: usunięte na czerwono z „−”, dopisane na zielono z „+”.
// Zaznaczanie wierszy (myszą, klawiaturą, polem wyboru), dołączanie do rozmowy i kopiowanie.

import { useCallback, useMemo, useRef, useState } from "react";
import { Checkbox } from "../../ui/checkbox";
import "./preview.css";
import { porownaj, tekstRoznic, type WierszRoznic } from "./differences";
import type { ZrodloPliku } from "./sources";
import { kopiujDoSchowka } from "./clipboard";
import { CEL_DOTYKU } from "./targets-touch";

const KONTEKST = 3;
const PROG_ZWINIECIA = 8;

const OPIS: Record<WierszRoznic["rodzaj"], string> = {
  rowne: "bez zmian",
  usuniete: "usunięty",
  dopisane: "dopisany",
};

type Element = { typ: "wiersz"; idx: number } | { typ: "przerwa"; id: number; od: number; do: number };

export interface WlasciwosciWidokuRoznic {
  sciezka: string;
  /** Wersja na serwerze (strona „usunięta” przy nadpisaniu). */
  wersjaSerwera: string;
  /** Wersja użytkownika (strona „dopisana”). */
  wersjaMoja: string;
  zrodlo?: ZrodloPliku;
  tytul?: string;
  /** Trwa zapis – przyciski wyboru są wyłączone. */
  zapisywanie?: boolean;
  komunikat?: string;
  naZachowajMoja?: () => void;
  naWezSerwerowa?: () => void;
  naScal?: () => void;
  naWroc?: () => void;
  naDolaczDoRozmowy?: (tekst: string, zrodlo: ZrodloPliku) => void;
}

export { kopiujDoSchowka };

export function WidokRoznic({
  sciezka,
  wersjaSerwera,
  wersjaMoja,
  zrodlo,
  tytul = "Różnice między wersjami",
  zapisywanie,
  komunikat,
  naZachowajMoja,
  naWezSerwerowa,
  naScal,
  naWroc,
  naDolaczDoRozmowy,
}: WlasciwosciWidokuRoznic) {
  const wiersze = useMemo(() => porownaj(wersjaSerwera, wersjaMoja), [wersjaSerwera, wersjaMoja]);
  const usuniete = wiersze.filter((w) => w.rodzaj === "usuniete").length;
  const dopisane = wiersze.filter((w) => w.rodzaj === "dopisane").length;
  const [rozwiniete, ustawRozwiniete] = useState<Set<number>>(new Set());
  const [zaznaczone, ustawZaznaczone] = useState<Set<number>>(new Set());
  const [status, ustawStatus] = useState("");
  const kontener = useRef<HTMLDivElement>(null);

  // Elementy listy: wiersze zmian z kontekstem; długie odcinki bez zmian zwinięte w przerwy.
  const elementy = useMemo<Element[]>(() => {
    const wynik: Element[] = [];
    let i = 0;
    let numerPrzerwy = 0;
    while (i < wiersze.length) {
      if (wiersze[i].rodzaj !== "rowne") {
        wynik.push({ typ: "wiersz", idx: i++ });
        continue;
      }
      let j = i;
      while (j < wiersze.length && wiersze[j].rodzaj === "rowne") j++;
      const dlugosc = j - i;
      const naPoczatku = i === 0;
      const naKoncu = j === wiersze.length;
      const wiodace = naPoczatku ? 0 : KONTEKST;
      const koncowe = naKoncu ? 0 : KONTEKST;
      const id = numerPrzerwy++;
      if (dlugosc > PROG_ZWINIECIA && dlugosc > wiodace + koncowe && !rozwiniete.has(id)) {
        for (let k = i; k < i + wiodace; k++) wynik.push({ typ: "wiersz", idx: k });
        wynik.push({ typ: "przerwa", id, od: i + wiodace, do: j - koncowe });
        for (let k = j - koncowe; k < j; k++) wynik.push({ typ: "wiersz", idx: k });
      } else {
        for (let k = i; k < j; k++) wynik.push({ typ: "wiersz", idx: k });
      }
      i = j;
    }
    return wynik;
  }, [wiersze, rozwiniete]);

  const przelacz = (idx: number) =>
    ustawZaznaczone((poprzednie) => {
      const nowe = new Set(poprzednie);
      if (nowe.has(idx)) nowe.delete(idx);
      else nowe.add(idx);
      return nowe;
    });

  // Zaznaczenie tekstu myszą lub klawiaturą (Shift + strzałki) przekłada się na zaznaczenie wierszy.
  const zZaznaczeniaTekstu = useCallback(() => {
    const zaznaczenie = window.getSelection();
    const el = kontener.current;
    if (!zaznaczenie || zaznaczenie.isCollapsed || !el) return;
    const idx = new Set<number>();
    const zakresy = Array.from({ length: zaznaczenie.rangeCount }, (_, i) => zaznaczenie.getRangeAt(i));
    el.querySelectorAll<HTMLElement>("tr[data-idx]").forEach((wiersz) => {
      if (zakresy.some((zakres) => zakres.intersectsNode(wiersz))) idx.add(Number(wiersz.dataset.idx));
    });
    if (idx.size > 0) ustawZaznaczone(idx);
  }, []);

  const wybrane = useMemo(
    () => wiersze.filter((_, i) => zaznaczone.has(i)),
    [wiersze, zaznaczone],
  );
  const zmienione = useMemo(() => wiersze.filter((w) => w.rodzaj !== "rowne"), [wiersze]);

  const naglowekFragmentu = `Fragment różnic w pliku ${sciezka} (- wersja na serwerze, + moja wersja):`;
  const tekstFragmentu = (lista: WierszRoznic[]) => `${naglowekFragmentu}\n\`\`\`diff\n${tekstRoznic(lista)}\n\`\`\``;

  const kopiuj = async () => {
    const lista = wybrane.length > 0 ? wybrane : zmienione;
    const udane = await kopiujDoSchowka(tekstRoznic(lista));
    ustawStatus(udane ? "Skopiowano do schowka." : "Nie udało się skopiować. Zaznacz tekst i skopiuj go ręcznie.");
  };

  const dolacz = () => {
    if (!naDolaczDoRozmowy || !zrodlo || wybrane.length === 0) return;
    naDolaczDoRozmowy(tekstFragmentu(wybrane), zrodlo);
    ustawStatus("Dołączono do rozmowy.");
  };

  const przycisk = `rounded-md border border-line-control bg-raised px-3 py-1.5 text-sm font-medium text-fg hover:bg-hover disabled:opacity-50 ${CEL_DOTYKU}`;
  const przyciskGlowny = `rounded-md bg-accent-fill px-3 py-1.5 text-sm font-medium text-on-accent hover:bg-accent-fill-hover disabled:opacity-50 ${CEL_DOTYKU}`;

  return (
    <section className="flex size-full min-h-0 flex-col" aria-label={tytul}>
      <div className="border-b border-line px-4 py-3">
        <h2 className="text-base font-semibold text-fg">{tytul}</h2>
        {komunikat && (
          <p role="alert" className="mt-1 text-sm text-fg">
            {komunikat}
          </p>
        )}
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg" aria-label="Legenda">
          <li className="flex items-center gap-1.5">
            <span className="roznice-wiersz-usuniete roznice-znak-usuniete rounded-sm px-1.5" aria-hidden>
              −
            </span>
            Wersja na serwerze – usunięte wiersze: {usuniete}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="roznice-wiersz-dopisane roznice-znak-dopisane rounded-sm px-1.5" aria-hidden>
              +
            </span>
            Twoja wersja – dopisane wiersze: {dopisane}
          </li>
        </ul>
      </div>

      <div
        ref={kontener}
        className="min-h-0 flex-1 overflow-auto"
        onMouseUp={zZaznaczeniaTekstu}
        onKeyUp={(event) => event.shiftKey && zZaznaczeniaTekstu()}
      >
        {zmienione.length === 0 ? (
          <p className="p-4 text-sm text-fg">Obie wersje mają identyczną treść.</p>
        ) : (
          <table className="roznice-tabela w-full border-collapse font-mono text-[13px]">
            <caption className="sr-only">
              Różnice w pliku {sciezka}: wiersze usunięte z wersji serwera i dopisane w Twojej wersji
            </caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Zaznaczenie</th>
                <th scope="col">Wiersz na serwerze</th>
                <th scope="col">Wiersz w Twojej wersji</th>
                <th scope="col">Zmiana</th>
                <th scope="col">Treść</th>
              </tr>
            </thead>
            <tbody>
              {elementy.map((element) => {
                if (element.typ === "przerwa") {
                  return (
                    <tr key={`p${element.id}`}>
                      <td colSpan={5} className="bg-side px-3 py-1 text-center font-sans text-xs text-muted">
                        <button
                          type="button"
                          className="underline"
                          onClick={() => ustawRozwiniete((s) => new Set(s).add(element.id))}
                        >
                          Pokaż niezmienione wiersze ({element.do - element.od})
                        </button>
                      </td>
                    </tr>
                  );
                }
                const wiersz = wiersze[element.idx];
                const wybrany = zaznaczone.has(element.idx);
                const klasa =
                  wiersz.rodzaj === "usuniete"
                    ? "roznice-wiersz-usuniete"
                    : wiersz.rodzaj === "dopisane"
                      ? "roznice-wiersz-dopisane"
                      : "";
                return (
                  <tr
                    key={element.idx}
                    data-idx={element.idx}
                    data-rodzaj={wiersz.rodzaj}
                    className={`${klasa} ${wybrany ? "roznice-wiersz-zaznaczony" : ""} align-top`}
                  >
                    <td className="w-8 px-2 py-0.5">
                      <Checkbox
                        checked={wybrany}
                        onChange={() => przelacz(element.idx)}
                        ariaLabel={`Zaznacz wiersz ${wiersz.nowy ?? wiersz.stary} (${OPIS[wiersz.rodzaj]})`}
                      />
                    </td>
                    <td className="w-10 select-none px-1 py-0.5 text-right text-muted">{wiersz.stary ?? ""}</td>
                    <td className="w-10 select-none px-1 py-0.5 text-right text-muted">{wiersz.nowy ?? ""}</td>
                    <td
                      className={`w-6 select-none px-1 py-0.5 text-center ${
                        wiersz.rodzaj === "usuniete"
                          ? "roznice-znak-usuniete"
                          : wiersz.rodzaj === "dopisane"
                            ? "roznice-znak-dopisane"
                            : ""
                      }`}
                    >
                      <span aria-hidden>{wiersz.rodzaj === "usuniete" ? "−" : wiersz.rodzaj === "dopisane" ? "+" : ""}</span>
                      <span className="sr-only">{OPIS[wiersz.rodzaj]}</span>
                    </td>
                    <td className="whitespace-pre-wrap break-words px-2 py-0.5" data-tresc>
                      {wiersz.tekst || " "}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
        <button type="button" className={przycisk} onClick={() => ustawZaznaczone(new Set(wiersze.flatMap((w, i) => (w.rodzaj === "rowne" ? [] : [i]))))}>
          Zaznacz zmiany
        </button>
        {zaznaczone.size > 0 && (
          <button type="button" className={przycisk} onClick={() => ustawZaznaczone(new Set())}>
            Odznacz
          </button>
        )}
        <button type="button" className={przycisk} onClick={kopiuj}>
          {wybrane.length > 0 ? "Kopiuj zaznaczone" : "Kopiuj różnice"}
        </button>
        {naDolaczDoRozmowy && zrodlo && (
          <button type="button" className={przycisk} onClick={dolacz} disabled={wybrane.length === 0}>
            Dołącz do rozmowy
          </button>
        )}
        <span role="status" className="text-sm text-muted">
          {wybrane.length > 0 ? `Zaznaczono wierszy: ${wybrane.length}. ` : ""}
          {status}
        </span>
      </div>

      {(naZachowajMoja || naWezSerwerowa || naScal || naWroc) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-side px-4 py-3">
          {naZachowajMoja && (
            <button type="button" className={przyciskGlowny} onClick={naZachowajMoja} disabled={zapisywanie}>
              Zachowaj moją wersję
            </button>
          )}
          {naWezSerwerowa && (
            <button type="button" className={przycisk} onClick={naWezSerwerowa} disabled={zapisywanie}>
              Weź wersję z serwera
            </button>
          )}
          {naScal && (
            <button type="button" className={przycisk} onClick={naScal} disabled={zapisywanie}>
              Scal ręcznie
            </button>
          )}
          {naWroc && (
            <button type="button" className={przycisk} onClick={naWroc} disabled={zapisywanie}>
              Wróć do edycji
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
