// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview-www/browser-on-live.tsx
// Responsibility:   Implements browser-on-live.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przeglądarka agenta na żywo: obraz Chromium z serwera, sterowanie po „Przejmij”, narzędzia inspekcji.
//
// Obraz przychodzi strumieniem klatek JPEG (channel-on-live.ts) i jest rysowany na canvasie. Mysz,
// dotyk i klawiatura są przekazywane do przeglądarki wyłącznie po przejęciu sterowania; do czasu
// „Oddaj agentowi” agent czeka. Konsola, sieć i elementy pokazuje panel narzędzi inspekcji
// (`renderujNarzedzia` — komponent NarzedziaInspekcji podglądu stron własnych, zasilany tym samym
// interfejsem `ZrodloInspekcji`); bez niego działa wbudowany, prosty widok zdarzeń.
//
// Panel „podglad-www” z adresem `na-zywo:` (shell/panels/panel-preview-www.tsx) składa ten komponent
// z NarzedziaInspekcji jako `renderujNarzedzia`. Komponent sam łączy się z serwerem i sam rozłącza
// przy odmontowaniu; zamiast własnego kanału przyjmuje też `kanal` z zewnątrz, gdy dwa miejsca mają
// pokazywać tę samą sesję. Wejście z kroku rozmowy, w którym agent używa narzędzi `browser_*`
// („Pokaż na żywo”), otwiera ten panel.

import {
  type FormEvent,
  type KeyboardEvent as ZdarzenieKlawiatury,
  type PointerEvent as ZdarzenieWskaznika,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import {
  type Klatka,
  KanalNaZywo,
  type ObrysElementu,
  type StanKanalu,
  mapujWspolrzedne,
} from "./channel-on-live";
import type { WezelDom, WpisKonsoli, WpisSieci, ZrodloInspekcji } from "./types";

export interface PrzegladarkaNaZywoProps {
  /** Kanał podglądu; domyślnie komponent tworzy własny i łączy się z serwerem. */
  kanal?: KanalNaZywo;
  /** Panel narzędzi inspekcji (konsola, sieć, elementy) zasilany kanałem. */
  renderujNarzedzia?: (zrodlo: ZrodloInspekcji) => ReactNode;
  /** Adres otwierany raz po połączeniu, gdy przeglądarka konta nie jest jeszcze otwarta; działającej sesji agenta nie rusza. */
  adresPoczatkowy?: string;
  className?: string;
}

const MODYFIKATORY = { alt: 1, ctrl: 2, meta: 4, shift: 8 } as const;
/** Ruch myszy wysyłany najwyżej co tyle ms (serwer ma własny limit wiadomości na sekundę). */
const ODSTEP_RUCHU_MS = 33;
const PROG_PRZEWIJANIA_DOTYKIEM = 10;

function modyfikatory(z: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): number {
  return (
    (z.altKey ? MODYFIKATORY.alt : 0) |
    (z.ctrlKey ? MODYFIKATORY.ctrl : 0) |
    (z.metaKey ? MODYFIKATORY.meta : 0) |
    (z.shiftKey ? MODYFIKATORY.shift : 0)
  );
}

function opisOpoznienia(ms: number | null): string {
  return ms === null ? "Opóźnienie: –" : `Opóźnienie: ${Math.round(ms)} ms`;
}

function komunikatStanu(stan: StanKanalu): string {
  if (stan.polaczenie === "laczenie") return "Łączenie z przeglądarką…";
  if (stan.polaczenie === "rozlaczono") return stan.komunikat || "Połączenie przerwane – łączenie ponowne…";
  if (stan.polaczenie === "zamkniete") return stan.komunikat || "Połączenie zamknięte.";
  if (!stan.aktywna) return stan.komunikat || "Przeglądarka nie jest teraz otwarta. Wpisz adres, aby otworzyć stronę.";
  if (stan.komunikat) return stan.komunikat;
  return stan.sterowanie === "uzytkownik"
    ? "Sterowanie przejęte – agent czeka."
    : "Sterowanie ma agent. Kliknij „Przejmij”, aby wpisywać i klikać.";
}

export function PrzegladarkaNaZywo({ kanal: kanalZewnetrzny, renderujNarzedzia, adresPoczatkowy, className }: PrzegladarkaNaZywoProps) {
  const wlasny = useRef<KanalNaZywo | null>(null);
  const poleAdresu = useId();
  const wcisniete = useRef(new Map<string, string>());
  const kanal = useMemo(() => {
    if (kanalZewnetrzny) return kanalZewnetrzny;
    wlasny.current ??= new KanalNaZywo();
    return wlasny.current;
  }, [kanalZewnetrzny]);

  const [stan, setStan] = useState<StanKanalu>(kanal.pobierzStan());
  const [opoznienie, setOpoznienie] = useState<{ ostatnie: number | null; mediana: number | null; p95: number | null }>({
    ostatnie: null,
    mediana: null,
    p95: null,
  });
  const [adres, setAdres] = useState("");
  const [edytujeAdres, setEdytujeAdres] = useState(false);
  const [obrys, setObrys] = useState<ObrysElementu | null>(null);
  const [wymiaryStrony, setWymiaryStrony] = useState({ w: 0, h: 0 });

  const canvas = useRef<HTMLCanvasElement | null>(null);
  const obszar = useRef<HTMLDivElement | null>(null);
  const strona = useRef({ w: 0, h: 0 });
  const dekodowanie = useRef<{ zajete: boolean; oczekuje: Klatka | null }>({ zajete: false, oczekuje: null });
  const ostatniRuch = useRef(0);
  const dotyk = useRef<{ x: number; y: number; przesunieto: boolean } | null>(null);

  const przejete = stan.sterowanie === "uzytkownik" && stan.aktywna;
  const polaczono = stan.polaczenie === "polaczono";
  const mozeSterowac = polaczono && przejete;

  // ---- połączenie i stan ------------------------------------------------------------------

  useEffect(() => {
    const odsubskrybuj = kanal.naStan(setStan);
    setStan(kanal.pobierzStan());
    kanal.polacz();
    return () => {
      odsubskrybuj();
      if (!kanalZewnetrzny) kanal.rozlacz();
    };
  }, [kanal, kanalZewnetrzny]);

  const adresPoczatkowyWyslany = useRef(false);
  useEffect(() => {
    if (!adresPoczatkowy || adresPoczatkowyWyslany.current || !polaczono || stan.aktywna) return;
    adresPoczatkowyWyslany.current = true;
    kanal.nawiguj(adresPoczatkowy);
  }, [adresPoczatkowy, polaczono, stan.aktywna, kanal]);

  useEffect(() => {
    if (!edytujeAdres) setAdres(stan.adres);
  }, [stan.adres, edytujeAdres]);

  useEffect(() => {
    const zegar = setInterval(
      () => setOpoznienie({ ostatnie: kanal.opoznienia.ostatni, mediana: kanal.opoznienia.mediana, p95: kanal.opoznienia.p95 }),
      1000,
    );
    return () => clearInterval(zegar);
  }, [kanal]);

  useEffect(() => {
    let zegar: ReturnType<typeof setTimeout> | null = null;
    const odsubskrybujWybor = kanal.naWskazanie(({ obrys: nowy }) => {
      setObrys(nowy);
      if (zegar) clearTimeout(zegar);
      if (nowy) zegar = setTimeout(() => setObrys(null), 4000);
    });
    // Podczas wskazywania obrys idzie za wskaźnikiem (nakładka Chromium nie trafia do strumienia).
    const odsubskrybujNajazd = kanal.naNajazd((nowy) => {
      if (zegar) clearTimeout(zegar);
      setObrys(nowy);
    });
    return () => {
      if (zegar) clearTimeout(zegar);
      odsubskrybujWybor();
      odsubskrybujNajazd();
    };
  }, [kanal]);

  // ---- obraz ------------------------------------------------------------------------------

  const rysuj = useCallback(
    (klatka: Klatka) => {
      const stanDekodowania = dekodowanie.current;
      if (stanDekodowania.zajete) {
        // Poprzednia klatka jeszcze się dekoduje: zostaje tylko najnowsza.
        stanDekodowania.oczekuje = klatka;
        return;
      }
      stanDekodowania.zajete = true;
      const obraz = new Image();
      const koniec = () => {
        stanDekodowania.zajete = false;
        const nastepna = stanDekodowania.oczekuje;
        stanDekodowania.oczekuje = null;
        if (nastepna) rysuj(nastepna);
      };
      obraz.onload = () => {
        const plotno = canvas.current;
        const kontekst = plotno?.getContext("2d");
        if (plotno && kontekst) {
          if (plotno.width !== obraz.naturalWidth || plotno.height !== obraz.naturalHeight) {
            plotno.width = obraz.naturalWidth;
            plotno.height = obraz.naturalHeight;
          }
          kontekst.drawImage(obraz, 0, 0);
          kanal.zapiszWyswietlenie(klatka);
        }
        koniec();
      };
      obraz.onerror = koniec;
      obraz.src = `data:image/jpeg;base64,${klatka.dane}`;
      if (klatka.w !== strona.current.w || klatka.h !== strona.current.h) {
        strona.current = { w: klatka.w, h: klatka.h };
        setWymiaryStrony({ w: klatka.w, h: klatka.h });
      }
    },
    [kanal],
  );

  useEffect(() => kanal.naKlatke(rysuj), [kanal, rysuj]);

  // Rozmiar strumienia dopasowany do panelu (bez zbędnych pikseli na wąskim ekranie).
  useEffect(() => {
    const element = obszar.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    let zegar: ReturnType<typeof setTimeout> | null = null;
    const zglos = () => {
      const skala = Math.min(window.devicePixelRatio || 1, 2);
      const szerokosc = Math.round(element.clientWidth * skala);
      if (szerokosc > 0) kanal.rozmiar(szerokosc, Math.round(Math.max(element.clientHeight, element.clientWidth * 0.6) * skala));
    };
    const obserwator = new ResizeObserver(() => {
      if (zegar) clearTimeout(zegar);
      zegar = setTimeout(zglos, 250);
    });
    obserwator.observe(element);
    zglos();
    return () => {
      if (zegar) clearTimeout(zegar);
      obserwator.disconnect();
    };
  }, [kanal, polaczono]);

  // ---- wejście użytkownika ----------------------------------------------------------------

  const wspolrzedne = useCallback((z: { clientX: number; clientY: number }) => {
    const plotno = canvas.current;
    if (!plotno) return null;
    return mapujWspolrzedne(z, plotno.getBoundingClientRect(), strona.current.w, strona.current.h);
  }, []);

  const przycisk = (z: ZdarzenieWskaznika): "lewy" | "srodkowy" | "prawy" =>
    z.button === 1 ? "srodkowy" : z.button === 2 ? "prawy" : "lewy";

  const naWcisniecie = (z: ZdarzenieWskaznika<HTMLCanvasElement>) => {
    if (!mozeSterowac) return;
    canvas.current?.focus({ preventScroll: true });
    z.currentTarget.setPointerCapture?.(z.pointerId);
    if (z.pointerType === "touch") {
      dotyk.current = { x: z.clientX, y: z.clientY, przesunieto: false };
      return;
    }
    const punkt = wspolrzedne(z);
    if (punkt) kanal.mysz("wcisnieto", punkt.x, punkt.y, { przycisk: przycisk(z), modyfikatory: modyfikatory(z), liczbaKlikniec: Math.min(z.detail || 1, 3) });
  };

  const naRuch = (z: ZdarzenieWskaznika<HTMLCanvasElement>) => {
    if (!mozeSterowac) return;
    if (z.pointerType === "touch") {
      const start = dotyk.current;
      if (!start) return;
      const dy = start.y - z.clientY;
      const dx = start.x - z.clientX;
      if (!start.przesunieto && Math.hypot(dx, dy) < PROG_PRZEWIJANIA_DOTYKIEM) return;
      start.przesunieto = true;
      const punkt = wspolrzedne(z);
      const skala = strona.current.w && canvas.current ? strona.current.w / canvas.current.getBoundingClientRect().width : 1;
      if (punkt) kanal.mysz("kolo", punkt.x, punkt.y, { dx: dx * skala, dy: dy * skala });
      start.x = z.clientX;
      start.y = z.clientY;
      return;
    }
    const teraz = performance.now();
    if (teraz - ostatniRuch.current < ODSTEP_RUCHU_MS) return;
    ostatniRuch.current = teraz;
    const punkt = wspolrzedne(z);
    if (punkt) kanal.mysz("ruch", punkt.x, punkt.y, { modyfikatory: modyfikatory(z) });
  };

  const naPuszczenie = (z: ZdarzenieWskaznika<HTMLCanvasElement>) => {
    if (!mozeSterowac) return;
    const punkt = wspolrzedne(z);
    if (z.pointerType === "touch") {
      const start = dotyk.current;
      dotyk.current = null;
      // Krótkie dotknięcie to kliknięcie; przeciągnięcie było już przewijaniem.
      if (start && !start.przesunieto && punkt) {
        kanal.mysz("wcisnieto", punkt.x, punkt.y, { przycisk: "lewy" });
        kanal.mysz("puszczono", punkt.x, punkt.y, { przycisk: "lewy" });
      }
      return;
    }
    if (punkt) kanal.mysz("puszczono", punkt.x, punkt.y, { przycisk: przycisk(z), modyfikatory: modyfikatory(z) });
  };

  useEffect(() => {
    const plotno = canvas.current;
    if (!plotno) return;
    const naKolo = (z: WheelEvent) => {
      if (!mozeSterowac) return;
      z.preventDefault();
      const punkt = wspolrzedne(z);
      const skala = z.deltaMode === 1 ? 40 : 1;
      if (punkt) kanal.mysz("kolo", punkt.x, punkt.y, { dx: z.deltaX * skala, dy: z.deltaY * skala, modyfikatory: modyfikatory(z) });
    };
    plotno.addEventListener("wheel", naKolo, { passive: false });
    return () => plotno.removeEventListener("wheel", naKolo);
  }, [kanal, mozeSterowac, wspolrzedne]);

  const naKlawisz = (rodzaj: "wcisnieto" | "puszczono") => (z: ZdarzenieKlawiatury<HTMLCanvasElement>) => {
    if (!mozeSterowac) return;
    // Wyjście z okna przeglądarki: klawiatura nie może zostać uwięziona w obrazie.
    if (z.key === "Escape" && z.shiftKey) {
      if (rodzaj === "wcisnieto") canvas.current?.blur();
      return;
    }
    z.preventDefault();
    if (rodzaj === "wcisnieto") wcisniete.current.set(z.code, z.key);
    else wcisniete.current.delete(z.code);
    kanal.klawisz(rodzaj, z.key, z.code, modyfikatory(z));
  };

  // Puszczenie klawisza poza obrazem (Alt+Tab, klik obok) nie dociera do płótna; bez tego
  // zdalna przeglądarka trzymałaby go wciśniętym.
  const puscWcisniete = () => {
    for (const [kod, klucz] of wcisniete.current) kanal.klawisz("puszczono", klucz, kod, 0);
    wcisniete.current.clear();
  };

  // ---- akcje paska ------------------------------------------------------------------------

  const wyslijAdres = (z: FormEvent) => {
    z.preventDefault();
    if (adres.trim()) kanal.nawiguj(adres.trim());
    setEdytujeAdres(false);
  };

  const mozeNawigowac = polaczono && (przejete || !stan.aktywna);
  const powodBrakuSterowania = "Najpierw kliknij „Przejmij”, aby sterować przeglądarką.";

  const zrodlo = kanal as ZrodloInspekcji;
  const opisPlotna = stan.tytul
    ? `Podgląd przeglądarki na żywo: ${stan.tytul}${przejete ? ". Sterowanie przejęte, klawiatura trafia do strony. Shift i Esc wychodzą z podglądu." : "."}`
    : "Podgląd przeglądarki na żywo";

  return (
    <section
      aria-label="Przeglądarka na żywo"
      className={`flex min-h-0 min-w-0 flex-col gap-2 text-fg ${className ?? ""}`}
      data-opoznienie-ms={opoznienie.mediana === null ? "" : Math.round(opoznienie.mediana)}
      data-sterowanie={stan.sterowanie}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1" role="group" aria-label="Nawigacja">
          <Button size="sm" variant="ghost" aria-label="Wstecz" title={mozeSterowac ? "Wstecz" : powodBrakuSterowania} disabled={!mozeSterowac} onClick={() => kanal.historia("wstecz")}>
            ◀
          </Button>
          <Button size="sm" variant="ghost" aria-label="Dalej" title={mozeSterowac ? "Dalej" : powodBrakuSterowania} disabled={!mozeSterowac} onClick={() => kanal.historia("dalej")}>
            ▶
          </Button>
          <Button size="sm" variant="ghost" aria-label="Odśwież" title={mozeSterowac ? "Odśwież" : powodBrakuSterowania} disabled={!mozeSterowac} onClick={() => kanal.historia("odswiez")}>
            ⟳
          </Button>
        </div>
        <form className="flex min-w-[10rem] flex-1 items-center gap-1" onSubmit={wyslijAdres}>
          <label className="sr-only" htmlFor={poleAdresu}>
            Adres strony
          </label>
          <input
            id={poleAdresu}
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={adres}
            disabled={!mozeNawigowac}
            title={mozeNawigowac ? undefined : powodBrakuSterowania}
            placeholder="https://"
            onFocus={() => setEdytujeAdres(true)}
            onBlur={() => setEdytujeAdres(false)}
            onChange={(z) => setAdres(z.target.value)}
            className="ui-kontrolka min-w-0 flex-1 rounded-md border border-line-control bg-app px-2 py-1 text-sm text-fg disabled:opacity-60"
          />
          <Button size="sm" variant="secondary" type="submit" disabled={!mozeNawigowac || !adres.trim()}>
            Otwórz
          </Button>
        </form>
        {stan.sterowanie === "uzytkownik" ? (
          <Button size="sm" variant="primary" disabled={!polaczono || !stan.aktywna} onClick={() => kanal.oddaj()}>
            Oddaj agentowi
          </Button>
        ) : (
          <Button size="sm" variant="secondary" disabled={!polaczono || !stan.aktywna} onClick={() => kanal.przejmij()}>
            Przejmij
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          aria-pressed={stan.wskazywanie}
          title={mozeSterowac ? "Wskaż element na stronie" : powodBrakuSterowania}
          disabled={!mozeSterowac}
          onClick={() => (stan.wskazywanie ? kanal.wylaczWskazywanie() : kanal.wlaczWskazywanie())}
        >
          Wskaż element
        </Button>
        <Badge tone={przejete ? "warning" : "neutral"}>{przejete ? "Steruje użytkownik" : "Steruje agent"}</Badge>
        <span className="text-xs text-muted" data-testid="opoznienie">
          {opisOpoznienia(opoznienie.ostatnie)}
        </span>
      </div>

      <div ref={obszar} className="relative min-h-[12rem] overflow-hidden rounded-md border border-line bg-raised">
        <canvas
          ref={canvas}
          role="img"
          aria-label={opisPlotna}
          tabIndex={mozeSterowac ? 0 : -1}
          width={640}
          height={400}
          className={`block h-auto w-full touch-none select-none ${mozeSterowac ? "cursor-crosshair outline-offset-[-2px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]" : ""} ${stan.aktywna ? "" : "hidden"}`}
          onPointerDown={naWcisniecie}
          onPointerMove={naRuch}
          onPointerUp={naPuszczenie}
          onPointerCancel={() => (dotyk.current = null)}
          onContextMenu={(z) => mozeSterowac && z.preventDefault()}
          onKeyDown={naKlawisz("wcisnieto")}
          onKeyUp={naKlawisz("puszczono")}
          onBlur={puscWcisniete}
        />
        {!stan.aktywna ? (
          <div className="grid min-h-[12rem] place-items-center p-6 text-center text-sm text-muted">
            {polaczono ? "Przeglądarka nie jest teraz otwarta." : stan.polaczenie === "zamkniete" ? "Połączenie zamknięte." : "Łączenie z przeglądarką…"}
          </div>
        ) : null}
        {obrys && wymiaryStrony.w > 0 ? (
          <div
            aria-hidden="true"
            data-testid="obrys-elementu"
            className="pointer-events-none absolute border-2 border-[var(--color-accent)] bg-[var(--color-accent-soft)]"
            style={{
              left: `${(obrys.x / wymiaryStrony.w) * 100}%`,
              top: `${(obrys.y / wymiaryStrony.h) * 100}%`,
              width: `${(obrys.w / wymiaryStrony.w) * 100}%`,
              height: `${(obrys.h / wymiaryStrony.h) * 100}%`,
            }}
          />
        ) : null}
      </div>

      <p role="status" className="text-xs text-muted" data-testid="stan-kanalu">
        {komunikatStanu(stan)}
      </p>
      {stan.powodZamkniecia === "bezczynnosc" || stan.powodZamkniecia === "zajete" ? (
        <div>
          <Button size="sm" variant="secondary" onClick={() => kanal.polaczPonownie()}>
            Połącz ponownie
          </Button>
        </div>
      ) : null}

      {renderujNarzedzia ? renderujNarzedzia(zrodlo) : <WidokZdarzen zrodlo={zrodlo} />}
    </section>
  );
}

// ---- wbudowany widok zdarzeń (gdy nie podano panelu narzędzi inspekcji) --------------------------

type Zakladka = "konsola" | "siec" | "elementy";
const ZAKLADKI: { id: Zakladka; nazwa: string }[] = [
  { id: "konsola", nazwa: "Konsola" },
  { id: "siec", nazwa: "Sieć" },
  { id: "elementy", nazwa: "Elementy" },
];

function WidokZdarzen({ zrodlo }: { zrodlo: ZrodloInspekcji }) {
  // Dwa podglądy obok siebie nie mogą dzielić identyfikatorów zakładek.
  const prefiks = useId();
  const [zakladka, setZakladka] = useState<Zakladka>("konsola");
  const [konsola, setKonsola] = useState<WpisKonsoli[]>([]);
  const [siec, setSiec] = useState<WpisSieci[]>([]);
  const [wezel, setWezel] = useState<WezelDom | null>(null);

  useEffect(
    () =>
      zrodlo.subskrybuj((z) => {
        if (z.rodzaj === "konsola") setKonsola((lista) => [...lista.slice(-499), z.wpis]);
        else if (z.rodzaj === "siec") setSiec((lista) => [...lista.slice(-499), z.wpis]);
        else if (z.rodzaj === "wskazano") {
          setWezel(z.wezel);
          setZakladka("elementy");
        }
      }),
    [zrodlo],
  );

  return (
    <div className="flex min-h-0 flex-col rounded-md border border-line bg-raised">
      <div role="tablist" aria-label="Narzędzia przeglądarki" className="flex gap-1 border-b border-line px-2 pt-1">
        {ZAKLADKI.map(({ id, nazwa }) => {
          const licznik = id === "konsola" ? konsola.length : id === "siec" ? siec.length : 0;
          return (
            <button
              key={id}
              id={`${prefiks}-zakladka-${id}`}
              type="button"
              role="tab"
              aria-selected={zakladka === id}
              aria-controls={`${prefiks}-panel-${id}`}
              onClick={() => setZakladka(id)}
              className={`ui-kontrolka rounded-t-sm px-3 py-1 text-sm ${zakladka === id ? "bg-app font-medium text-fg" : "text-muted hover:text-fg"}`}
            >
              {nazwa}
              {licznik ? ` (${licznik})` : ""}
            </button>
          );
        })}
      </div>
      <div id={`${prefiks}-panel-${zakladka}`} role="tabpanel" aria-labelledby={`${prefiks}-zakladka-${zakladka}`} tabIndex={0} className="max-h-56 overflow-auto p-2 font-mono text-xs">
        {zakladka === "konsola" ? (
          konsola.length ? (
            <ul className="flex flex-col gap-1">
              {konsola.map((w, i) => (
                <li key={i} data-poziom={w.poziom} className={w.poziom === "error" ? "text-danger" : w.poziom === "warn" ? "text-warning" : "text-fg"}>
                  <span className="mr-2 uppercase">{w.poziom}</span>
                  {w.tekst}
                  {w.zrodlo ? <span className="ml-2 text-muted">({w.zrodlo}{w.wiersz ? `:${w.wiersz}` : ""})</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Brak wpisów konsoli.</p>
          )
        ) : null}
        {zakladka === "siec" ? (
          siec.length ? (
            <table className="w-full text-left">
              <caption className="sr-only">Żądania sieciowe strony</caption>
              <thead>
                <tr className="text-muted">
                  <th scope="col" className="pr-2 font-normal">Metoda</th>
                  <th scope="col" className="pr-2 font-normal">Adres</th>
                  <th scope="col" className="pr-2 font-normal">Status</th>
                  <th scope="col" className="font-normal">Czas</th>
                </tr>
              </thead>
              <tbody>
                {siec.map((w, i) => (
                  <tr key={i} className={w.status === 0 || w.status >= 400 ? "text-danger" : ""}>
                    <td className="pr-2">{w.metoda}</td>
                    <td className="max-w-[24rem] truncate pr-2" title={w.adres}>{w.adres}</td>
                    <td className="pr-2">{w.status || "błąd"}</td>
                    <td>{w.czasMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-muted">Brak żądań sieciowych.</p>
          )
        ) : null}
        {zakladka === "elementy" ? (
          wezel ? (
            <div data-testid="opis-elementu">
              <p className="mb-1 text-fg">{wezel.selektor}</p>
              <pre className="mb-2 whitespace-pre-wrap break-all text-muted">{wezel.outerHTML}</pre>
              {wezel.pudelko ? (
                <p className="text-muted">
                  Rozmiar: {Math.round(wezel.pudelko.szerokosc)} × {Math.round(wezel.pudelko.wysokosc)} px
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-muted">Włącz „Wskaż element” i kliknij element na stronie.</p>
          )
        ) : null}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
