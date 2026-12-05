// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/view-files.tsx
// Responsibility:   Implements view-files.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Lista i siatka plików: miniatury, zaznaczanie (pole, Shift+klik, Ctrl+klik), klawiatura
// (strzałki, Enter, Spacja, F2, Delete, Ctrl+A) i przeciąganie do rozmowy w drugim panelu.
//
// Wiersz to trzy sąsiednie kontrolki – pole zaznaczenia, przycisk otwarcia i menu „…” –
// a nie opcja listy zawierająca kontrolki, bo takie zagnieżdżenie czytniki ekranu pomijają.

import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import { formatSize } from "../../run-state";
import { Checkbox, IconButton, Menu, Stagger, type MenuEntry } from "../../ui";
import { MoreIcon } from "../_office/icons";
import { miniaturaUrl, type PlikPrzestrzeni } from "./api";
import { nazwaPliku, rodzajPliku, zakres } from "./sorting";

export type Widok = "siatka" | "lista";

/** Typ przeciąganego pliku do rozmowy w drugim panelu (odbiór: powłoka). */
export const TYP_PRZECIAGANIA = "application/x-nexus-plik";

export interface WidokPlikowProps {
  pliki: PlikPrzestrzeni[];
  widok: Widok;
  zaznaczone: ReadonlySet<string>;
  /** Wersje miniatur po nadpisaniu pliku (id → sha256), żeby przeglądarka nie trzymała starej. */
  wersje: Readonly<Record<string, string>>;
  /** Wiersz, który po wejściu z adresu `?plik=` ma być zaznaczony i przewinięty do widoku. */
  wyrozniony?: string | null;
  menu: (plik: PlikPrzestrzeni) => MenuEntry[];
  naZaznaczenie: (nowe: Set<string>) => void;
  naOtworz: (plik: PlikPrzestrzeni) => void;
  naZmianeNazwy: (plik: PlikPrzestrzeni) => void;
  naUsuniecie: (pliki: PlikPrzestrzeni[]) => void;
  /** Wiersz zaczyna być przeciągany. */
  naPrzeciaganie?: (pliki: PlikPrzestrzeni[]) => void;
}

const MOZE_MIEC_MINIATURE = /^(image|video)\/|^application\/pdf/;

function data(iso: string): string {
  const kiedy = new Date(iso);
  return Number.isNaN(kiedy.getTime()) ? "" : kiedy.toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
}

function Miniatura({ plik, wersja, duza }: { plik: PlikPrzestrzeni; wersja?: string; duza: boolean }) {
  const [blad, setBlad] = useState(false);
  const wymiar = duza ? "aspect-4/3 w-full" : "size-11";
  const pokaz = MOZE_MIEC_MINIATURE.test(plik.mime) && !blad;
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-md bg-hover text-muted ${wymiar}`} aria-hidden="true">
      {pokaz ? (
        <img src={miniaturaUrl(plik.id, wersja)} alt="" loading="lazy" className="size-full object-cover" onError={() => setBlad(true)} />
      ) : (
        <span className="text-[10px] font-semibold uppercase tracking-wide">
          {(plik.name.split(".").pop() ?? "").slice(0, 4) || "plik"}
        </span>
      )}
    </span>
  );
}

export function WidokPlikow(p: WidokPlikowProps) {
  const przyciski = useRef(new Map<string, HTMLButtonElement>());
  const [aktywny, setAktywny] = useState<string | null>(null);
  const kotwica = useRef<string | null>(null);
  const identyfikatory = useMemo(() => p.pliki.map((plik) => plik.id), [p.pliki]);
  // Tylko jeden wiersz jest w kolejności tabulacji (roving tabindex); po zmianie listy
  // wracamy do pierwszego, gdy poprzedni zniknął.
  const biezacy = aktywny && identyfikatory.includes(aktywny) ? aktywny : (identyfikatory[0] ?? null);

  useEffect(() => {
    if (!p.wyrozniony) return;
    const przycisk = przyciski.current.get(p.wyrozniony);
    if (przycisk) {
      setAktywny(p.wyrozniony);
      przycisk.scrollIntoView?.({ block: "center" });
    }
  }, [p.wyrozniony, p.pliki]);

  const ustaw = (id: string, ogniskuj = true) => {
    setAktywny(id);
    if (ogniskuj) przyciski.current.get(id)?.focus();
  };

  const przelacz = (id: string) => {
    const nowe = new Set(p.zaznaczone);
    if (nowe.has(id)) nowe.delete(id);
    else nowe.add(id);
    kotwica.current = id;
    p.naZaznaczenie(nowe);
  };

  const zaznaczZakres = (doId: string) => {
    const od = identyfikatory.indexOf(kotwica.current ?? doId);
    const wynik = new Set(zakres(identyfikatory, od < 0 ? 0 : od, identyfikatory.indexOf(doId)));
    p.naZaznaczenie(wynik);
  };

  const kolumny = (): number => {
    if (p.widok === "lista") return 1;
    const elementy = [...przyciski.current.values()];
    const gora = elementy[0]?.closest("li")?.offsetTop;
    if (gora === undefined) return 1;
    return Math.max(1, elementy.filter((element) => element.closest("li")?.offsetTop === gora).length);
  };

  const klawisz = (zdarzenie: KeyboardEvent<HTMLElement>) => {
    const cel = (zdarzenie.target as HTMLElement).closest<HTMLElement>("[data-wiersz]");
    const id = cel?.dataset.wiersz;
    const ctrl = zdarzenie.ctrlKey || zdarzenie.metaKey;
    if (ctrl && zdarzenie.key.toLowerCase() === "a") {
      if ((zdarzenie.target as HTMLElement).closest("input, textarea")) return;
      zdarzenie.preventDefault();
      kotwica.current = identyfikatory[0] ?? null;
      p.naZaznaczenie(new Set(identyfikatory));
      return;
    }
    if (!id) return;
    const indeks = identyfikatory.indexOf(id);
    const plik = p.pliki[indeks];
    const przycisk = (zdarzenie.target as HTMLElement).closest("button[data-otworz]");
    if (!przycisk) return;
    let cel_: number | null = null;
    const k = kolumny();
    switch (zdarzenie.key) {
      case "ArrowDown":
        cel_ = indeks + k;
        break;
      case "ArrowUp":
        cel_ = indeks - k;
        break;
      case "ArrowRight":
        if (p.widok === "siatka") cel_ = indeks + 1;
        break;
      case "ArrowLeft":
        if (p.widok === "siatka") cel_ = indeks - 1;
        break;
      case "Home":
        cel_ = 0;
        break;
      case "End":
        cel_ = identyfikatory.length - 1;
        break;
      case " ":
        zdarzenie.preventDefault();
        przelacz(id);
        return;
      case "F2":
        zdarzenie.preventDefault();
        p.naZmianeNazwy(plik);
        return;
      case "Delete": {
        zdarzenie.preventDefault();
        p.naUsuniecie(p.zaznaczone.has(id) ? p.pliki.filter((pozycja) => p.zaznaczone.has(pozycja.id)) : [plik]);
        return;
      }
      default:
        return;
    }
    if (cel_ === null || cel_ < 0 || cel_ >= identyfikatory.length) {
      zdarzenie.preventDefault();
      return;
    }
    zdarzenie.preventDefault();
    const nastepny = identyfikatory[cel_];
    if (zdarzenie.shiftKey) {
      if (!kotwica.current) kotwica.current = id;
      const od = identyfikatory.indexOf(kotwica.current);
      p.naZaznaczenie(new Set(zakres(identyfikatory, od, cel_)));
    }
    ustaw(nastepny);
  };

  const kliknij = (zdarzenie: MouseEvent<HTMLButtonElement>, plik: PlikPrzestrzeni) => {
    setAktywny(plik.id);
    if (zdarzenie.shiftKey) {
      zaznaczZakres(plik.id);
    } else if (zdarzenie.ctrlKey || zdarzenie.metaKey) {
      przelacz(plik.id);
    } else {
      kotwica.current = plik.id;
      p.naOtworz(plik);
    }
  };

  const przeciagnij = (zdarzenie: DragEvent<HTMLLIElement>, plik: PlikPrzestrzeni) => {
    const wybrane = p.zaznaczone.has(plik.id) ? p.pliki.filter((pozycja) => p.zaznaczone.has(pozycja.id)) : [plik];
    zdarzenie.dataTransfer.effectAllowed = "copy";
    zdarzenie.dataTransfer.setData(
      TYP_PRZECIAGANIA,
      JSON.stringify({ id: plik.id, nazwa: nazwaPliku(plik), mime: plik.mime, ids: wybrane.map((pozycja) => pozycja.id) }),
    );
    zdarzenie.dataTransfer.setData("text/plain", wybrane.map(nazwaPliku).join(", "));
    p.naPrzeciaganie?.(wybrane);
  };

  const siatka = p.widok === "siatka";
  return (
    <div onKeyDown={klawisz}>
      {/* Lista dociera po odpowiedzi serwera, więc kaskada nie zderza się z przejściem
       widoku – ono skończyło się wcześniej (motion, sekcje „Choreografia” i „Przejścia między widokami”). */}
      <Stagger
        as="ul"
        aria-label="Pliki"
        className={siatka ? "grid grid-cols-2 gap-3 @xl:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-5" : "flex flex-col gap-1"}
      >
        {p.pliki.map((plik) => {
          const nazwa = nazwaPliku(plik);
          const zaznaczony = p.zaznaczone.has(plik.id);
          const opis = `${formatSize(plik.size)} · ${data(plik.created_at)}`;
          return (
            <li
              key={plik.id}
              data-wiersz={plik.id}
              draggable
              onDragStart={(zdarzenie) => przeciagnij(zdarzenie, plik)}
              className={`group relative rounded-xl border transition-colors ${
                zaznaczony || p.wyrozniony === plik.id ? "border-accent bg-accent-soft" : "border-line bg-raised hover:border-line-strong"
              } ${siatka ? "flex flex-col p-2" : "flex items-center gap-1 px-2 py-1"}`}
            >
              {/* Na ekranie dotykowym pole zaznaczenia ma 44 px pola trafienia: klik w otoczkę też zaznacza. */}
              <div
                className={`grid place-items-center pointer-coarse:size-11 ${siatka ? "absolute top-3 left-3 z-10 rounded-md bg-app/80 p-1" : "shrink-0"}`}
                onClick={(zdarzenie) => zdarzenie.target === zdarzenie.currentTarget && przelacz(plik.id)}
              >
                <Checkbox checked={zaznaczony} ariaLabel={`Zaznacz ${nazwa}`} onChange={() => przelacz(plik.id)} />
              </div>
              <button
                type="button"
                data-otworz=""
                ref={(element) => {
                  if (element) przyciski.current.set(plik.id, element);
                  else przyciski.current.delete(plik.id);
                }}
                tabIndex={plik.id === biezacy ? 0 : -1}
                onFocus={() => setAktywny(plik.id)}
                onClick={(zdarzenie) => kliknij(zdarzenie, plik)}
                title={nazwa}
                className={`ui-kontrolka min-w-0 rounded-lg text-left ${
                  siatka ? "flex flex-1 flex-col gap-2" : "flex min-h-11 flex-1 items-center gap-3 px-1"
                }`}
              >
                <Miniatura plik={plik} wersja={p.wersje[plik.id]} duza={siatka} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{nazwa}</span>
                  {plik.tytul && <span className="block truncate text-xs text-subtle">{plik.name}</span>}
                  <span className="block truncate text-xs text-muted">{siatka ? opis : rodzajPliku(plik.mime)}</span>
                </span>
                {!siatka && (
                  <>
                    <span className="hidden w-24 shrink-0 text-right text-xs text-muted tabular-nums @xl:block">
                      {formatSize(plik.size)}
                    </span>
                    <span className="hidden w-28 shrink-0 text-right text-xs text-muted @2xl:block">{data(plik.created_at)}</span>
                  </>
                )}
              </button>
              <div className={siatka ? "absolute top-2 right-2 z-10" : "shrink-0"}>
                <Menu
                  align="end"
                  label={`Działania pliku ${nazwa}`}
                  trigger={
                    <IconButton
                      icon={<MoreIcon />}
                      label={`Działania pliku ${nazwa}`}
                      size="sm"
                      hideTooltip
                      className="pointer-coarse:size-11!"
                    />
                  }
                  items={p.menu(plik)}
                />
              </div>
            </li>
          );
        })}
      </Stagger>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
