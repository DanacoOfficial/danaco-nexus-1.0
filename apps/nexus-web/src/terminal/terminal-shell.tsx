// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/terminal/terminal-shell.tsx
// Responsibility:   Implements terminal-shell.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Terminal w panelu okna: karty z powłoką bash w piaskownicy serwera.
//
// Eksport dla panelu `terminal` (montaż po stronie powłoki): <TerminalPowloki projekt="nazwa" />.
// Każda karta to osobne połączenie WebSocket i osobny xterm.js; kod xterm ładuje dopiero
// pierwsza karta (SesjaTerminala).

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { PlusIcon } from "../components/icons";
import { CloseIcon } from "../ui/icons";
import { Button } from "../ui/button";
import { Samouczek } from "./tutorial";
import { SesjaTerminala, type StanSesji, type UchwytSesji } from "./session-terminal";
import { WykazPolecen } from "./index-commands";
import { nazwyProgramow, type Polecenie } from "./commands";
import type { LimityTerminala } from "./protocol";
import { samouczekObejrzany, zapamietajSamouczek } from "./tutorial-steps";
import { TEKSTY } from "./text";

export interface TerminalPowlokiProps {
  /** Nazwa projektu Kodu, w którego katalogu otwiera się powłoka. */
  projekt: string;
  /** Wywoływane przyciskiem „Zamknij terminal” (pokazywanym tylko, gdy panel to przekaże). */
  naZamknij?: () => void;
}

interface Karta {
  id: number;
  numer: number;
  /** Zmiana wartości uruchamia sesję od nowa w tej samej karcie. */
  uruchomienie: number;
}

/** Bez informacji z serwera zakładamy większy limit; ostateczną decyzję podejmuje serwer (kod 4429). */
const LIMIT_DOMYSLNY = 4;

function KartyTerminala({ projekt, naZamknij }: TerminalPowlokiProps) {
  const licznik = useRef(1);
  const [karty, setKarty] = useState<Karta[]>([{ id: 1, numer: 1, uruchomienie: 0 }]);
  const [aktywna, setAktywna] = useState(1);
  const [stany, setStany] = useState<Record<number, StanSesji>>({});
  const [limity, setLimity] = useState<LimityTerminala | null>(null);
  const [dostepne, setDostepne] = useState<ReadonlySet<string> | null>(null);
  const [samouczekOtwarty, setSamouczekOtwarty] = useState(() => !samouczekObejrzany());
  const [komunikat, setKomunikat] = useState("");
  const uchwyty = useRef(new Map<number, UchwytSesji>());

  const limit = limity?.terminale ?? LIMIT_DOMYSLNY;
  const pelny = karty.length >= limit;

  // Wykaz programów piaskownicy; bez odpowiedzi (starszy serwer, błąd) wszystkie polecenia zostają aktywne.
  useEffect(() => {
    const przerwij = new AbortController();
    void fetch("/api/terminal/polecenia", { signal: przerwij.signal, credentials: "same-origin" })
      .then((odpowiedz) => (odpowiedz.ok ? odpowiedz.json() : null))
      .then((dane) => setDostepne(nazwyProgramow(dane)))
      .catch(() => undefined);
    return () => przerwij.abort();
  }, []);

  const dodaj = useCallback(() => {
    if (karty.length >= limit) {
      setKomunikat(TEKSTY.limitOsiagniety(limit));
      return;
    }
    licznik.current += 1;
    const nowa: Karta = { id: licznik.current, numer: licznik.current, uruchomienie: 0 };
    setKarty((poprzednie) => [...poprzednie, nowa]);
    setAktywna(nowa.id);
    setKomunikat("");
  }, [karty.length, limit]);

  const zamknij = (id: number) => {
    setKarty((poprzednie) => {
      const indeks = poprzednie.findIndex((karta) => karta.id === id);
      const reszta = poprzednie.filter((karta) => karta.id !== id);
      if (id === aktywna && reszta.length > 0) setAktywna(reszta[Math.min(indeks, reszta.length - 1)]!.id);
      return reszta;
    });
    setStany((poprzednie) => {
      const { [id]: _pomijany, ...reszta } = poprzednie;
      return reszta;
    });
    setKomunikat("");
  };

  const uruchomPonownie = (id: number) => setKarty((poprzednie) => poprzednie.map((karta) => (karta.id === id ? { ...karta, uruchomienie: karta.uruchomienie + 1 } : karta)));

  const uchwytAktywnej = () => uchwyty.current.get(aktywna);

  const wstaw = (polecenie: Polecenie) => {
    const udane = uchwytAktywnej()?.wstaw(polecenie.przyklad);
    setKomunikat(udane ? "" : TEKSTY.brakPolaczenia);
  };

  const kopiuj = async () => {
    const skopiowane = await uchwytAktywnej()?.kopiuj();
    setKomunikat(skopiowane ? TEKSTY.skopiowano : TEKSTY.brakZaznaczenia);
  };

  const wklej = async () => {
    const udane = await uchwytAktywnej()?.wklej();
    setKomunikat(udane === false ? TEKSTY.schowekZablokowany : "");
  };

  const zamknijSamouczek = (otwarty: boolean) => {
    setSamouczekOtwarty(otwarty);
    if (!otwarty) {
      zapamietajSamouczek();
      uchwytAktywnej()?.fokus();
    }
  };

  const naKlawiszKarty = (zdarzenie: KeyboardEvent<HTMLElement>, indeks: number, id: number) => {
    if (zdarzenie.key === "Delete") {
      zdarzenie.preventDefault();
      const sasiad = karty[indeks + 1] ?? karty[indeks - 1];
      zamknij(id);
      if (sasiad) queueMicrotask(() => document.getElementById(`karta-terminala-${sasiad.id}`)?.focus());
      return;
    }
    const skok = zdarzenie.key === "ArrowRight" ? 1 : zdarzenie.key === "ArrowLeft" ? -1 : 0;
    if (zdarzenie.key === "Home" || zdarzenie.key === "End" || skok !== 0) {
      zdarzenie.preventDefault();
      const cel = zdarzenie.key === "Home" ? 0 : zdarzenie.key === "End" ? karty.length - 1 : (indeks + skok + karty.length) % karty.length;
      const karta = karty[cel];
      if (karta) {
        setAktywna(karta.id);
        document.getElementById(`karta-terminala-${karta.id}`)?.focus();
      }
    }
  };

  const aktywnaKarta = karty.find((karta) => karta.id === aktywna);
  const stanAktywnej = stany[aktywna];
  const opisStanu = !stanAktywnej
    ? ""
    : stanAktywnej.stan === "ponawianie"
      ? TEKSTY.stan.ponawianie(stanAktywnej.proba ?? 1, Math.round((stanAktywnej.zaMs ?? 0) / 1000))
      : TEKSTY.stan[stanAktywnej.stan];

  return (
    <div className="flex size-full min-h-0 flex-col bg-app text-fg">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line px-2 py-1.5">
        <div role="tablist" aria-label={TEKSTY.karty} className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto">
          {karty.map((karta, indeks) => {
            const wybrana = karta.id === aktywna;
            const nazwa = TEKSTY.nazwaKarty(karta.numer);
            return (
              <button
                key={karta.id}
                id={`karta-terminala-${karta.id}`}
                type="button"
                role="tab"
                aria-selected={wybrana}
                aria-controls={`panel-terminala-${karta.id}`}
                aria-keyshortcuts="Delete"
                tabIndex={wybrana ? 0 : -1}
                onClick={() => setAktywna(karta.id)}
                onKeyDown={(zdarzenie) => naKlawiszKarty(zdarzenie, indeks, karta.id)}
                className={`ui-kontrolka shrink-0 rounded-md border px-3 text-sm ${wybrana ? "border-line-strong bg-raised text-fg" : "border-transparent text-muted hover:text-fg"}`}
                style={{ minBlockSize: "var(--control-sm)" }}
              >
                {nazwa}
                {stany[karta.id]?.stan === "ponawianie" ? <span aria-hidden="true"> …</span> : null}
              </button>
            );
          })}
        </div>
        {aktywnaKarta ? (
          <button
            type="button"
            aria-label={TEKSTY.zamknijKarte(TEKSTY.nazwaKarty(aktywnaKarta.numer))}
            title={TEKSTY.zamknijKarte(TEKSTY.nazwaKarty(aktywnaKarta.numer))}
            onClick={() => zamknij(aktywnaKarta.id)}
            className="ui-kontrolka grid shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-fg"
            style={{ inlineSize: "var(--control-sm)", blockSize: "var(--control-sm)" }}
          >
            <CloseIcon size={14} />
          </button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          iconStart={<PlusIcon size={16} />}
          onClick={dodaj}
          disabled={pelny}
          disabledReason={pelny ? TEKSTY.limitOsiagniety(limit) : undefined}
        >
          {TEKSTY.nowaKarta}
        </Button>
        <span className="text-xs text-subtle">
          {limity ? TEKSTY.licznik(karty.length, limity.terminale) : null}
        </span>
        <span className="ms-auto flex flex-wrap items-center gap-1">
          <WykazPolecen naWybor={wstaw} dostepne={dostepne} />
          <Button size="sm" variant="secondary" onClick={() => void kopiuj()}>
            {TEKSTY.kopiuj}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void wklej()}>
            {TEKSTY.wklej}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => uchwytAktywnej()?.przerwij()} title={TEKSTY.przerwijOpis}>
            {TEKSTY.przerwij}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSamouczekOtwarty(true)}>
            {TEKSTY.samouczek}
          </Button>
          {naZamknij ? (
            <Button size="sm" variant="ghost" onClick={naZamknij}>
              {TEKSTY.zamknijTerminal}
            </Button>
          ) : null}
        </span>
      </div>

      <div className="relative min-h-0 flex-1">
        {karty.map((karta) => (
          <div
            key={`${karta.id}-${karta.uruchomienie}`}
            id={`panel-terminala-${karta.id}`}
            role="tabpanel"
            aria-labelledby={`karta-terminala-${karta.id}`}
            hidden={karta.id !== aktywna}
            className="absolute inset-0"
          >
            <SesjaTerminala
              ref={(uchwyt) => {
                if (uchwyt) uchwyty.current.set(karta.id, uchwyt);
                else uchwyty.current.delete(karta.id);
              }}
              projekt={projekt}
              aktywna={karta.id === aktywna}
              naStan={(stan) => setStany((poprzednie) => ({ ...poprzednie, [karta.id]: stan }))}
              naLimity={setLimity}
              naUruchomPonownie={() => uruchomPonownie(karta.id)}
            />
          </div>
        ))}
        {karty.length === 0 ? (
          <div className="grid size-full place-items-center p-6 text-center">
            <div className="grid gap-3">
              <p className="text-sm text-muted">{TEKSTY.brakKart}</p>
              <Button variant="primary" onClick={dodaj}>
                {TEKSTY.otworzTerminal}
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex min-h-8 items-center justify-between gap-3 border-t border-line px-3 py-1 text-xs text-muted" role="status" aria-live="polite">
        <span>{komunikat || opisStanu}</span>
        <span className="hidden text-subtle sm:inline">Ctrl+C przerywa · Ctrl+Shift+C/V kopiuje i wkleja · Ctrl+F szuka</span>
      </div>

      <Samouczek otwarty={samouczekOtwarty} naZmiane={zamknijSamouczek} />
    </div>
  );
}

export function TerminalPowloki(props: TerminalPowlokiProps) {
  // Zmiana projektu zaczyna terminal od nowa: powłoka działa w katalogu projektu.
  return <KartyTerminala key={props.projekt} {...props} />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
