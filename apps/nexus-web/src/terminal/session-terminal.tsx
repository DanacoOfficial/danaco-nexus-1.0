// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/session-terminal.tsx
// Responsibility:   Implements session-terminal.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Jedna karta terminala: xterm.js (ładowany na żądanie) połączony z powłoką przez WebSocket.
//
// Kod xterm nie trafia do pakietu powłoki: `import()` w efekcie tworzy osobne kawałki,
// pobierane dopiero przy pierwszym otwarciu terminala.

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Terminal } from "@xterm/xterm";
import type { SearchAddon } from "@xterm/addon-search";
import { useReducedMotion } from "../ui/use-reduced-motion";
import { Button } from "../ui/button";
import { TEKSTY } from "./text";
import { KROJ_TERMINALA, motywZTokenow, obserwujMotyw } from "./theme";
import { PolaczenieTerminala, type StanPolaczenia } from "./connection";
import type { LimityTerminala } from "./protocol";

export interface StanSesji {
  stan: StanPolaczenia | "wczytywanie" | "blad";
  /** Komunikat po polsku, gdy sesja się zakończyła albo wczytanie nie powiodło. */
  komunikat?: string;
  proba?: number;
  zaMs?: number;
}

export interface UchwytSesji {
  /** Wstawia tekst do wiersza poleceń (bez Enter). Zwraca false, gdy połączenie nie jest otwarte. */
  wstaw(tekst: string): boolean;
  /** Ctrl+C: przerywa działające polecenie. */
  przerwij(): void;
  /** Kopiuje zaznaczenie do schowka; zwraca skopiowany tekst albo null. */
  kopiuj(): Promise<string | null>;
  /** Wkleja ze schowka; zwraca false, gdy przeglądarka nie zezwala na odczyt. */
  wklej(): Promise<boolean>;
  szukaj(): void;
  fokus(): void;
}

export interface SesjaTerminalaProps {
  projekt: string;
  aktywna: boolean;
  naStan: (stan: StanSesji) => void;
  naLimity: (limity: LimityTerminala) => void;
  naUruchomPonownie: () => void;
  ref?: Ref<UchwytSesji>;
}

export function SesjaTerminala({ projekt, aktywna, naStan, naLimity, naUruchomPonownie, ref }: SesjaTerminalaProps) {
  const kontener = useRef<HTMLDivElement>(null);
  const terminal = useRef<Terminal | null>(null);
  const polaczenie = useRef<PolaczenieTerminala | null>(null);
  const szukanie = useRef<SearchAddon | null>(null);
  const pasekSzukania = useRef<HTMLInputElement>(null);
  const aktywnaRef = useRef(aktywna);
  aktywnaRef.current = aktywna;
  const stanRef = useRef<StanSesji["stan"]>("wczytywanie");
  const ograniczony = useReducedMotion();
  const [stan, setStan] = useState<StanSesji>({ stan: "wczytywanie" });
  const [szukanieOtwarte, setSzukanieOtwarte] = useState(false);
  const [fraza, setFraza] = useState("");
  // Wywołania zwrotne trzymane w referencjach: efekt budujący terminal nie może startować od nowa przy każdym renderze.
  const zwrotki = useRef({ naStan, naLimity });
  zwrotki.current = { naStan, naLimity };

  const ustawStan = (nowy: StanSesji) => {
    stanRef.current = nowy.stan;
    setStan(nowy);
    zwrotki.current.naStan(nowy);
  };

  useImperativeHandle(ref, () => ({
    wstaw(tekst) {
      const czysty = tekst.replace(/[\r\n]+/g, " ");
      if (stanRef.current !== "polaczono" || !polaczenie.current) return false;
      polaczenie.current.wyslij(czysty);
      terminal.current?.focus();
      return true;
    },
    przerwij() {
      polaczenie.current?.wyslij("\x03");
      terminal.current?.focus();
    },
    async kopiuj() {
      const zaznaczenie = terminal.current?.getSelection() ?? "";
      if (!zaznaczenie) return null;
      try {
        await navigator.clipboard.writeText(zaznaczenie);
        return zaznaczenie;
      } catch {
        return null;
      }
    },
    async wklej() {
      try {
        const tekst = await navigator.clipboard.readText();
        if (tekst) terminal.current?.paste(tekst);
        terminal.current?.focus();
        return true;
      } catch {
        return false;
      }
    },
    szukaj() {
      setSzukanieOtwarte(true);
      setTimeout(() => pasekSzukania.current?.focus(), 0);
    },
    fokus() {
      terminal.current?.focus();
    },
  }));

  useEffect(() => {
    let zywy = true;
    let zwolnij: (() => void) | null = null;

    void (async () => {
      let biblioteki;
      try {
        biblioteki = await Promise.all([
          import("@xterm/xterm"),
          import("@xterm/addon-fit"),
          import("@xterm/addon-search"),
          import("@xterm/addon-web-links"),
          import("@xterm/xterm/css/xterm.css"),
        ]);
        // Krój musi być wczytany przed pomiarem komórki znaku, inaczej siatka wychodzi krzywa.
        await document.fonts?.load?.('13px "Cascadia Code"').catch(() => undefined);
      } catch {
        if (zywy) ustawStan({ stan: "blad", komunikat: "Nie udało się wczytać terminala. Odśwież stronę i spróbuj ponownie." });
        return;
      }
      if (!zywy || !kontener.current) return;
      const [{ Terminal: Xterm }, { FitAddon }, { SearchAddon: Szukanie }, { WebLinksAddon }] = biblioteki;

      const term = new Xterm({
        fontFamily: KROJ_TERMINALA,
        fontSize: 13,
        cursorBlink: !ograniczony,
        scrollback: 5000,
        theme: motywZTokenow(),
        allowProposedApi: false,
      });
      const dopasowanie = new FitAddon();
      const wyszukiwanie = new Szukanie();
      term.loadAddon(dopasowanie);
      term.loadAddon(wyszukiwanie);
      term.loadAddon(new WebLinksAddon((_zdarzenie, adres) => window.open(adres, "_blank", "noopener,noreferrer")));
      term.open(kontener.current);
      term.textarea?.setAttribute("aria-label", "Wiersz poleceń terminala");
      terminal.current = term;
      szukanie.current = wyszukiwanie;

      const laczenie = new PolaczenieTerminala(
        { projekt },
        {
          naDane: (bajty) => term.write(bajty),
          naStan: (nowy, szczegoly) => {
            if (nowy === "zakonczono") return;
            ustawStan({ stan: nowy, proba: szczegoly?.proba, zaMs: szczegoly?.za_ms });
          },
          naGotowe: (_sesja, limity, ponownie) => {
            // Serwer odtwarza ostatnie wyjście po dołączeniu – bez czyszczenia ekran miałby je dwa razy.
            if (ponownie) term.reset();
            zwrotki.current.naLimity(limity);
          },
          naKoniec: (komunikat) => ustawStan({ stan: "zakonczono", komunikat }),
        },
      );
      polaczenie.current = laczenie;

      const dane = term.onData((tekst) => laczenie.wyslij(tekst));
      const binarne = term.onBinary((tekst) => laczenie.wyslijBajty(Uint8Array.from(tekst, (znak) => znak.charCodeAt(0) & 0xff)));
      const rozmiar = term.onResize(({ cols, rows }) => laczenie.zmienRozmiar(cols, rows));

      // Kopiuj/wklej/szukaj: skróty z Shiftem (Ctrl+C bez Shifta zostaje przerwaniem).
      term.attachCustomKeyEventHandler((zdarzenie) => {
        if (zdarzenie.type !== "keydown") return true;
        const klawisz = zdarzenie.key.toLowerCase();
        const polecenie = zdarzenie.ctrlKey || zdarzenie.metaKey;
        // Bez pułapki klawiatury (WCAG 2.1.2): Tab uzupełnia w powłoce, a Shift+Tab wychodzi z terminala.
        if (zdarzenie.key === "Tab" && zdarzenie.shiftKey && !polecenie && !zdarzenie.altKey) return false;
        if (polecenie && zdarzenie.shiftKey && klawisz === "c") {
          zdarzenie.preventDefault();
          const zaznaczenie = term.getSelection();
          if (zaznaczenie) void navigator.clipboard?.writeText(zaznaczenie).catch(() => undefined);
          return false;
        }
        if ((polecenie && zdarzenie.shiftKey && klawisz === "v") || (zdarzenie.metaKey && !zdarzenie.shiftKey && klawisz === "v")) {
          zdarzenie.preventDefault();
          void navigator.clipboard?.readText().then((tekst) => tekst && term.paste(tekst)).catch(() => undefined);
          return false;
        }
        if (zdarzenie.metaKey && !zdarzenie.shiftKey && klawisz === "c" && term.hasSelection()) {
          zdarzenie.preventDefault();
          void navigator.clipboard?.writeText(term.getSelection()).catch(() => undefined);
          return false;
        }
        if (polecenie && !zdarzenie.shiftKey && !zdarzenie.altKey && klawisz === "f") {
          zdarzenie.preventDefault();
          setSzukanieOtwarte(true);
          setTimeout(() => pasekSzukania.current?.focus(), 0);
          return false;
        }
        return true;
      });

      const dopasuj = () => {
        const el = kontener.current;
        if (!el || el.offsetWidth === 0 || el.offsetHeight === 0) return;
        try {
          dopasowanie.fit();
        } catch {
          /* karta ukryta albo jeszcze bez wymiarów */
        }
      };
      let klatka = 0;
      const obserwatorRozmiaru =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver(() => {
              cancelAnimationFrame(klatka);
              klatka = requestAnimationFrame(dopasuj);
            });
      if (kontener.current) obserwatorRozmiaru?.observe(kontener.current);

      const odepnijMotyw = odswiezajMotyw(term);
      dopasuj();
      laczenie.zmienRozmiar(term.cols, term.rows);
      ustawStan({ stan: "laczenie" });
      laczenie.start();
      if (aktywnaRef.current) term.focus();

      zwolnij = () => {
        cancelAnimationFrame(klatka);
        obserwatorRozmiaru?.disconnect();
        odepnijMotyw();
        dane.dispose();
        binarne.dispose();
        rozmiar.dispose();
        // Zamknięcie karty: ramka 1000, serwer kończy proces od razu.
        laczenie.zamknij();
        term.dispose();
        terminal.current = null;
        polaczenie.current = null;
        szukanie.current = null;
      };
    })();

    return () => {
      zywy = false;
      zwolnij?.();
    };
    // Terminal powstaje raz na kartę i projekt; reszta przychodzi przez referencje.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projekt]);

  // Karta wraca na wierzch: dopasowanie rozmiaru i fokus.
  useEffect(() => {
    if (aktywna) terminal.current?.focus();
  }, [aktywna]);

  const szukajDalej = (wstecz: boolean) => {
    if (!fraza) return;
    if (wstecz) szukanie.current?.findPrevious(fraza);
    else szukanie.current?.findNext(fraza);
  };
  const zamknijSzukanie = () => {
    setSzukanieOtwarte(false);
    szukanie.current?.clearDecorations();
    terminal.current?.focus();
  };

  const koniec = stan.stan === "zakonczono" || stan.stan === "blad";

  return (
    <div className="relative size-full" role="group" aria-label={`Terminal projektu ${projekt}`}>
      <div ref={kontener} className="size-full overflow-hidden p-2" style={{ background: "var(--code)" }} />
      {szukanieOtwarte ? (
        <div
          className="absolute end-3 top-3 flex items-center gap-1 rounded-lg border border-line bg-raised p-1 shadow-medium"
          style={{ zIndex: "var(--z-dropdown)" }}
          role="search"
          onKeyDown={(zdarzenie) => {
            if (zdarzenie.key === "Escape") {
              zdarzenie.stopPropagation();
              zamknijSzukanie();
            }
          }}
        >
          <input
            ref={pasekSzukania}
            value={fraza}
            onChange={(zdarzenie) => setFraza(zdarzenie.target.value)}
            onKeyDown={(zdarzenie) => {
              if (zdarzenie.key === "Enter") {
                zdarzenie.preventDefault();
                szukajDalej(zdarzenie.shiftKey);
              }
            }}
            aria-label={TEKSTY.szukaj}
            placeholder={TEKSTY.szukaj}
            className="h-8 w-40 rounded-sm bg-app px-2 text-sm text-fg outline-none"
          />
          <Button size="xs" variant="ghost" onClick={() => szukajDalej(true)}>
            Poprzedni
          </Button>
          <Button size="xs" variant="ghost" onClick={() => szukajDalej(false)}>
            Następny
          </Button>
          <Button size="xs" variant="ghost" onClick={zamknijSzukanie}>
            Zamknij
          </Button>
        </div>
      ) : null}
      {koniec && stan.komunikat ? (
        <div
          role="alert"
          className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-raised p-3 text-sm text-fg shadow-medium"
        >
          <span>{stan.komunikat}</span>
          <Button size="sm" variant="primary" onClick={naUruchomPonownie}>
            Uruchom ponownie
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function odswiezajMotyw(term: Terminal): () => void {
  return obserwujMotyw(() => {
    term.options.theme = motywZTokenow();
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
