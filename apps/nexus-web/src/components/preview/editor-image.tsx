// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/preview/editor-image.tsx
// Responsibility:   Implements editor-image.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Edytor obrazów PNG i JPEG w oknie: kadr z proporcjami, obrót, odbicia, zmiana rozmiaru,
// jasność i kontrast – wszystko na płótnie po stronie klienta. Zapis NADPISUJE plik
// z kontrolą If-Match: gdy plik zmienił się na serwerze, użytkownik wybiera
// „Wczytaj wersję z serwera” albo „Zapisz mimo to”. Komponent ładuje się na żądanie
// (React.lazy) i nie zna adresów API – wczytanie i zapis wykonuje gospodarz (Pliki, Chmura).

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { MaskCanvas, type MaskHandle } from "../../modules/images/mask-canvas";
import { Checkbox } from "../../ui";
import {
  BEZ_KOREKTY,
  MAKS_PIKSELI,
  PROPORCJE,
  czyKorekta,
  dopasujKadrDoProporcji,
  filtrCss,
  formatZapisu,
  jakoscJpeg,
  kadrPoczatkowy,
  macierzTransformacji,
  przesunKadr,
  stosunekProporcji,
  wymiaryDozwolone,
  wymiaryPoObrocie,
  wymiaryPoZmianieRozmiaru,
  zastosujKorekte,
  zmienKadr,
  type Korekta,
  type ProporcjaKadru,
  type Prostokat,
  type Uchwyt,
  type Wymiary,
} from "./image-operations";
import { CEL_DOTYKU } from "./targets-touch";

/**
 * Zgłaszana przez ``zapisz`` gospodarza, gdy serwer odpowiedział 412. ``etag`` to aktualny
 * znacznik pliku na serwerze (w postaci gotowej do ``If-Match``) – „Zapisz mimo to” używa go.
 */
export class KonfliktZapisu extends Error {
  readonly etag: string;
  constructor(etag: string, wiadomosc = "Plik zmienił się na serwerze.") {
    super(wiadomosc);
    this.name = "KonfliktZapisu";
    this.etag = etag;
  }
}

export interface EdytorObrazuProps {
  nazwa: string;
  mime: string;
  wczytaj: () => Promise<{ blob: Blob; etag: string }>;
  zapisz: (blob: Blob, etag: string) => Promise<{ etag: string }>;
  naZamknij: () => void;
  /** Zlecenie poprawy zaznaczonego obszaru; ``maska`` to PNG (data URL) w wymiarach ``obraz``. */
  naPoprawZNexusem?: (zlecenie: { maska: string; obraz: Blob }) => void | Promise<void>;
}

type Narzedzie = "kadr" | "rozmiar" | "kolory" | "maska";

const MAKS_HISTORIA = 10;
const przycisk = `inline-flex items-center justify-center gap-1.5 rounded-xl border border-line px-3 py-2 text-sm font-medium transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${CEL_DOTYKU}`;
const przyciskGlowny = `inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent-fill px-4 py-2 text-sm font-medium text-on-accent transition-colors hover:bg-accent-fill-hover focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${CEL_DOTYKU}`;
const pole = "w-24 rounded-xl border border-line bg-app px-3 py-2 text-sm outline-none focus:border-accent";

const UCHWYTY: { id: Uchwyt; klasa: string; kursor: string }[] = [
  { id: "nw", klasa: "left-0 top-0 -translate-x-1/2 -translate-y-1/2", kursor: "nwse-resize" },
  { id: "n", klasa: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2", kursor: "ns-resize" },
  { id: "ne", klasa: "left-full top-0 -translate-x-1/2 -translate-y-1/2", kursor: "nesw-resize" },
  { id: "e", klasa: "left-full top-1/2 -translate-x-1/2 -translate-y-1/2", kursor: "ew-resize" },
  { id: "se", klasa: "left-full top-full -translate-x-1/2 -translate-y-1/2", kursor: "nwse-resize" },
  { id: "s", klasa: "left-1/2 top-full -translate-x-1/2 -translate-y-1/2", kursor: "ns-resize" },
  { id: "sw", klasa: "left-0 top-full -translate-x-1/2 -translate-y-1/2", kursor: "nesw-resize" },
  { id: "w", klasa: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2", kursor: "ew-resize" },
];

function nowePlotno(szerokosc: number, wysokosc: number): HTMLCanvasElement {
  const plotno = document.createElement("canvas");
  plotno.width = szerokosc;
  plotno.height = wysokosc;
  return plotno;
}

function kontekst(plotno: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = plotno.getContext("2d");
  if (!ctx) throw new Error("Ta przeglądarka nie potrafi edytować obrazów.");
  return ctx;
}

async function dekoduj(blob: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  if (typeof createImageBitmap === "function") return createImageBitmap(blob);
  const adres = URL.createObjectURL(blob);
  try {
    const obraz = new Image();
    obraz.src = adres;
    await obraz.decode();
    return obraz;
  } finally {
    URL.revokeObjectURL(adres);
  }
}

function doBlob(plotno: HTMLCanvasElement, format: string, jakosc?: number): Promise<Blob> {
  return new Promise((rozwiaz, odrzuc) => {
    plotno.toBlob((blob) => (blob ? rozwiaz(blob) : odrzuc(new Error("Nie udało się przygotować obrazu do zapisu."))), format, jakosc);
  });
}

export function EdytorObrazu({ nazwa, mime, wczytaj, zapisz, naZamknij, naPoprawZNexusem }: EdytorObrazuProps) {
  const format = formatZapisu(mime);
  const roboczy = useRef<HTMLCanvasElement | null>(null);
  const podglad = useRef<HTMLCanvasElement>(null);
  const historia = useRef<HTMLCanvasElement[]>([]);
  const etag = useRef("");
  const maska = useRef<MaskHandle>(null);
  const przeciaganie = useRef<{ uchwyt: Uchwyt | "ruch"; x: number; y: number; kadr: Prostokat } | null>(null);

  const [stan, setStan] = useState<"laduje" | "gotowy" | "blad">("laduje");
  const [komunikat, setKomunikat] = useState("");
  const [wersja, setWersja] = useState(0);
  const [zmieniony, setZmieniony] = useState(false);
  const [zapisuje, setZapisuje] = useState(false);
  const [konflikt, setKonflikt] = useState<KonfliktZapisu | null>(null);
  const [potwierdzZamkniecie, setPotwierdzZamkniecie] = useState(false);
  const [narzedzie, setNarzedzie] = useState<Narzedzie>("kadr");
  const [proporcja, setProporcja] = useState<ProporcjaKadru>("dowolne");
  const [kadr, setKadr] = useState<Prostokat | null>(null);
  const [korekta, setKorekta] = useState<Korekta>(BEZ_KOREKTY);
  const [jakosc, setJakosc] = useState(90);
  const [zachowajProporcje, setZachowajProporcje] = useState(true);
  const [docelowa, setDocelowa] = useState<Wymiary>({ szerokosc: 0, wysokosc: 0 });
  const [pedzel, setPedzel] = useState(32);
  const [maskaPusta, setMaskaPusta] = useState(true);
  const [obrazMaski, setObrazMaski] = useState<{ blob: Blob; adres: string } | null>(null);

  const wymiary = useMemo<Wymiary | null>(() => {
    void wersja;
    const r = roboczy.current;
    return r ? { szerokosc: r.width, wysokosc: r.height } : null;
  }, [wersja]);

  const ustawRoboczy = useCallback((plotno: HTMLCanvasElement, wpis = true) => {
    if (wpis && roboczy.current) historia.current = [...historia.current, roboczy.current].slice(-MAKS_HISTORIA);
    roboczy.current = plotno;
    setDocelowa({ szerokosc: plotno.width, wysokosc: plotno.height });
    setKadr(null);
    setWersja((n) => n + 1);
  }, []);

  const wczytajZSerwera = useCallback(async () => {
    setStan("laduje");
    setKomunikat("");
    setKonflikt(null);
    try {
      const { blob, etag: znacznik } = await wczytaj();
      const zrodlo = await dekoduj(blob);
      if (!wymiaryDozwolone({ szerokosc: zrodlo.width, wysokosc: zrodlo.height })) {
        throw new Error(`Obraz jest za duży do edycji w oknie (najwyżej ${MAKS_PIKSELI / 1_000_000} megapikseli).`);
      }
      const plotno = nowePlotno(zrodlo.width, zrodlo.height);
      kontekst(plotno).drawImage(zrodlo, 0, 0);
      etag.current = znacznik;
      historia.current = [];
      roboczy.current = null;
      ustawRoboczy(plotno, false);
      setKorekta(BEZ_KOREKTY);
      setZmieniony(false);
      setStan("gotowy");
    } catch (blad) {
      setKomunikat(blad instanceof Error && blad.message ? blad.message : "Nie udało się wczytać obrazu.");
      setStan("blad");
    }
  }, [wczytaj, ustawRoboczy]);

  useEffect(() => {
    void wczytajZSerwera();
    // Wczytanie tylko przy otwarciu; ponowne – z przycisku po konflikcie.
  }, []);

  // Rysowanie podglądu z płótna roboczego.
  useEffect(() => {
    const cel = podglad.current;
    const zrodlo = roboczy.current;
    if (!cel || !zrodlo || stan !== "gotowy") return;
    cel.width = zrodlo.width;
    cel.height = zrodlo.height;
    cel.getContext("2d")?.drawImage(zrodlo, 0, 0);
  }, [wersja, stan]);

  useEffect(
    () => () => {
      if (obrazMaski) URL.revokeObjectURL(obrazMaski.adres);
    },
    [obrazMaski],
  );

  // Początkowy kadr przy wejściu w narzędzie lub po zmianie obrazu.
  useEffect(() => {
    // Postać funkcyjna: kadr ustawiony w tej samej chwili z przycisku proporcji wygrywa z domyślnym.
    if (narzedzie === "kadr" && wymiary && !kadr) setKadr((biezacy) => biezacy ?? kadrPoczatkowy(wymiary, stosunekProporcji(proporcja)));
  }, [narzedzie, wymiary, kadr, proporcja]);

  const zmienNarzedzie = async (nowe: Narzedzie) => {
    setKomunikat("");
    if (nowe === "maska") {
      const plotno = splaszcz();
      if (!plotno) return;
      try {
        const blob = await doBlob(plotno, "image/png");
        setObrazMaski({ blob, adres: URL.createObjectURL(blob) });
        setMaskaPusta(true);
      } catch (blad) {
        setKomunikat(blad instanceof Error ? blad.message : "Nie udało się przygotować obrazu.");
        return;
      }
    }
    setNarzedzie(nowe);
  };

  /** Wbija oczekującą korektę kolorów w płótno robocze (potrzebne przed maską i zapisem). */
  const splaszcz = (): HTMLCanvasElement | null => {
    const zrodlo = roboczy.current;
    if (!zrodlo) return null;
    if (!czyKorekta(korekta)) return zrodlo;
    const kopia = nowePlotno(zrodlo.width, zrodlo.height);
    const ctx = kontekst(kopia);
    ctx.drawImage(zrodlo, 0, 0);
    const dane = ctx.getImageData(0, 0, kopia.width, kopia.height);
    zastosujKorekte(dane.data, korekta);
    ctx.putImageData(dane, 0, 0);
    ustawRoboczy(kopia);
    setKorekta(BEZ_KOREKTY);
    setZmieniony(true);
    return kopia;
  };

  const zastosuj = (dziala: (zrodlo: HTMLCanvasElement) => HTMLCanvasElement) => {
    const zrodlo = roboczy.current;
    if (!zrodlo) return;
    try {
      ustawRoboczy(dziala(zrodlo));
      setZmieniony(true);
      setKomunikat("");
    } catch (blad) {
      setKomunikat(blad instanceof Error ? blad.message : "Nie udało się wykonać operacji.");
    }
  };

  const obroc = (cwierc: number) =>
    zastosuj((zrodlo) => {
      const rozmiar = { szerokosc: zrodlo.width, wysokosc: zrodlo.height };
      const po = wymiaryPoObrocie(rozmiar, cwierc);
      const cel = nowePlotno(po.szerokosc, po.wysokosc);
      const ctx = kontekst(cel);
      ctx.setTransform(...macierzTransformacji(rozmiar, cwierc));
      ctx.drawImage(zrodlo, 0, 0);
      return cel;
    });

  const odbij = (poziomo: boolean) =>
    zastosuj((zrodlo) => {
      const rozmiar = { szerokosc: zrodlo.width, wysokosc: zrodlo.height };
      const cel = nowePlotno(rozmiar.szerokosc, rozmiar.wysokosc);
      const ctx = kontekst(cel);
      ctx.setTransform(...macierzTransformacji(rozmiar, 0, { poziomo, pionowo: !poziomo }));
      ctx.drawImage(zrodlo, 0, 0);
      return cel;
    });

  const zastosujKadr = () => {
    if (!kadr) return;
    zastosuj((zrodlo) => {
      const cel = nowePlotno(kadr.szerokosc, kadr.wysokosc);
      kontekst(cel).drawImage(zrodlo, kadr.x, kadr.y, kadr.szerokosc, kadr.wysokosc, 0, 0, kadr.szerokosc, kadr.wysokosc);
      return cel;
    });
  };

  const zastosujRozmiar = () =>
    zastosuj((zrodlo) => {
      if (!wymiaryDozwolone(docelowa)) {
        throw new Error(`Wymiary muszą być dodatnie, a obraz nie może mieć więcej niż ${MAKS_PIKSELI / 1_000_000} megapikseli.`);
      }
      const cel = nowePlotno(docelowa.szerokosc, docelowa.wysokosc);
      const ctx = kontekst(cel);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(zrodlo, 0, 0, docelowa.szerokosc, docelowa.wysokosc);
      return cel;
    });

  const zastosujKolory = () => {
    if (splaszcz()) setKomunikat("");
  };

  const cofnij = () => {
    const poprzednie = historia.current.at(-1);
    if (!poprzednie) return;
    historia.current = historia.current.slice(0, -1);
    roboczy.current = poprzednie;
    setDocelowa({ szerokosc: poprzednie.width, wysokosc: poprzednie.height });
    setKadr(null);
    setWersja((n) => n + 1);
    setZmieniony(historia.current.length > 0 || czyKorekta(korekta));
  };

  /** Obraz do zapisu: płótno robocze z wbitą korektą kolorów. */
  const przygotujBlob = async (): Promise<Blob> => {
    const zrodlo = roboczy.current;
    if (!zrodlo) throw new Error("Brak obrazu do zapisu.");
    let plotno = zrodlo;
    if (czyKorekta(korekta)) {
      plotno = nowePlotno(zrodlo.width, zrodlo.height);
      const ctx = kontekst(plotno);
      ctx.drawImage(zrodlo, 0, 0);
      const dane = ctx.getImageData(0, 0, plotno.width, plotno.height);
      zastosujKorekte(dane.data, korekta);
      ctx.putImageData(dane, 0, 0);
    }
    return doBlob(plotno, format, format === "image/jpeg" ? jakoscJpeg(jakosc) : undefined);
  };

  const zapiszObraz = async (znacznik: string = etag.current) => {
    if (zapisuje) return;
    setZapisuje(true);
    setKomunikat("");
    try {
      const blob = await przygotujBlob();
      const wynik = await zapisz(blob, znacznik);
      etag.current = wynik.etag;
      setKonflikt(null);
      // Korekta jest już w pliku: wbijamy ją w płótno, żeby podgląd nie stosował jej drugi raz.
      if (czyKorekta(korekta)) {
        const kopia = nowePlotno(roboczy.current!.width, roboczy.current!.height);
        const ctx = kontekst(kopia);
        ctx.drawImage(roboczy.current!, 0, 0);
        const dane = ctx.getImageData(0, 0, kopia.width, kopia.height);
        zastosujKorekte(dane.data, korekta);
        ctx.putImageData(dane, 0, 0);
        roboczy.current = kopia;
        setKorekta(BEZ_KOREKTY);
        setWersja((n) => n + 1);
      }
      historia.current = [];
      setZmieniony(false);
      setKomunikat(`Zapisano: ${roboczy.current!.width} × ${roboczy.current!.height} px`);
    } catch (blad) {
      if (blad instanceof KonfliktZapisu) setKonflikt(blad);
      else setKomunikat(blad instanceof Error && blad.message ? blad.message : "Nie udało się zapisać obrazu.");
    } finally {
      setZapisuje(false);
    }
  };

  const zamknij = () => {
    if (zmieniony && !potwierdzZamkniecie) setPotwierdzZamkniecie(true);
    else naZamknij();
  };

  const zleczPoprawe = async () => {
    const dane = maska.current?.toDataUrl();
    if (!dane || !obrazMaski || !naPoprawZNexusem) return;
    try {
      await naPoprawZNexusem({ maska: dane, obraz: obrazMaski.blob });
    } catch (blad) {
      setKomunikat(blad instanceof Error && blad.message ? blad.message : "Nie udało się zlecić poprawy.");
    }
  };

  const klawisze = (zdarzenie: KeyboardEvent<HTMLDivElement>) => {
    const ctrl = zdarzenie.ctrlKey || zdarzenie.metaKey;
    if (ctrl && zdarzenie.key.toLowerCase() === "s") {
      zdarzenie.preventDefault();
      void zapiszObraz();
    } else if (ctrl && zdarzenie.key.toLowerCase() === "z") {
      zdarzenie.preventDefault();
      cofnij();
    } else if (zdarzenie.key === "Escape") {
      zdarzenie.stopPropagation();
      zamknij();
    }
  };

  // --- kadr: mysz, dotyk i klawiatura ---------------------------------------------------

  const skala = (): number => {
    const element = podglad.current;
    const prostokat = element?.getBoundingClientRect();
    return element && prostokat && prostokat.width > 0 ? element.width / prostokat.width : 1;
  };

  const start = (zdarzenie: PointerEvent<HTMLElement>, uchwyt: Uchwyt | "ruch") => {
    if (!kadr) return;
    zdarzenie.stopPropagation();
    zdarzenie.currentTarget.setPointerCapture?.(zdarzenie.pointerId);
    przeciaganie.current = { uchwyt, x: zdarzenie.clientX, y: zdarzenie.clientY, kadr };
  };

  const ruch = (zdarzenie: PointerEvent<HTMLElement>) => {
    const stan0 = przeciaganie.current;
    if (!stan0 || !wymiary) return;
    const s = skala();
    const dx = (zdarzenie.clientX - stan0.x) * s;
    const dy = (zdarzenie.clientY - stan0.y) * s;
    setKadr(
      stan0.uchwyt === "ruch"
        ? przesunKadr(stan0.kadr, dx, dy, wymiary)
        : zmienKadr(stan0.kadr, stan0.uchwyt, dx, dy, wymiary, stosunekProporcji(proporcja)),
    );
  };

  const koniec = () => {
    przeciaganie.current = null;
  };

  const klawiszeKadru = (zdarzenie: KeyboardEvent<HTMLDivElement>) => {
    if (!kadr || !wymiary) return;
    const krok = zdarzenie.altKey ? 1 : 10;
    const wektor: Record<string, [number, number]> = {
      ArrowLeft: [-krok, 0],
      ArrowRight: [krok, 0],
      ArrowUp: [0, -krok],
      ArrowDown: [0, krok],
    };
    const ruchKlawisza = wektor[zdarzenie.key];
    if (!ruchKlawisza) return;
    zdarzenie.preventDefault();
    const stosunek = stosunekProporcji(proporcja);
    if (zdarzenie.shiftKey) {
      // Shift + strzałki zmienia rozmiar od prawego dolnego narożnika.
      // Przy stałej proporcji rozmiar prowadzi szerokość, więc ruch góra–dół przeliczamy na nią.
      const dx = ruchKlawisza[0] || (stosunek ? ruchKlawisza[1] * stosunek : 0);
      setKadr(zmienKadr(kadr, "se", dx, ruchKlawisza[1], wymiary, stosunek));
    } else {
      setKadr(przesunKadr(kadr, ruchKlawisza[0], ruchKlawisza[1], wymiary));
    }
  };

  const wybierzProporcje = (nowa: ProporcjaKadru) => {
    setProporcja(nowa);
    if (wymiary) {
      const stosunek = stosunekProporcji(nowa);
      setKadr(kadr ? dopasujKadrDoProporcji(kadr, wymiary, stosunek) : kadrPoczatkowy(wymiary, stosunek));
    }
  };

  const zmienDocelowa = (zmiana: { szerokosc?: number; wysokosc?: number }) => {
    if (!wymiary) return;
    const baza = zachowajProporcje ? wymiary : docelowa;
    setDocelowa(wymiaryPoZmianieRozmiaru(baza, zmiana, zachowajProporcje));
  };

  const podgladStyl = { filter: filtrCss(korekta) };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Edytor obrazu – ${nazwa}`}
      className="flex h-full min-h-0 w-full flex-col bg-app text-fg"
      onKeyDown={klawisze}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-line/60 px-4 py-3">
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">Edytor obrazu – {nazwa}</h2>
        {format === "image/jpeg" && (
          <label className="flex items-center gap-2 text-sm">
            <span>Jakość JPEG: {jakosc}%</span>
            <input
              type="range"
              min={50}
              max={100}
              value={jakosc}
              onChange={(e) => setJakosc(Number(e.target.value))}
              aria-label="Jakość JPEG"
            />
          </label>
        )}
        <button type="button" className={przycisk} onClick={cofnij} disabled={historia.current.length === 0 || stan !== "gotowy"}>
          Cofnij
        </button>
        <button
          type="button"
          className={przyciskGlowny}
          onClick={() => void zapiszObraz()}
          disabled={stan !== "gotowy" || zapisuje || !zmieniony}
        >
          {zapisuje ? "Zapisywanie…" : "Zapisz"}
        </button>
        <button type="button" className={przycisk} onClick={zamknij}>
          Zamknij
        </button>
      </header>

      <div role="status" aria-live="polite" className="px-4 pt-2 text-sm text-muted empty:hidden">
        {stan === "laduje" ? "Wczytywanie obrazu…" : komunikat}
      </div>

      {potwierdzZamkniecie && (
        <div
          role="alertdialog"
          aria-label="Niezapisane zmiany"
          className="mx-4 mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-raised p-3 text-sm"
        >
          <span className="flex-1">Zmiany nie zostały zapisane. Zamknąć edytor bez zapisu?</span>
          <button type="button" className={przycisk} onClick={() => setPotwierdzZamkniecie(false)}>
            Wróć do edycji
          </button>
          <button type="button" className={przycisk} onClick={naZamknij}>
            Zamknij bez zapisu
          </button>
        </div>
      )}

      {konflikt && (
        <div role="alert" className="mx-4 mt-2 rounded-xl border border-danger/50 bg-raised p-3 text-sm">
          <p className="font-medium">Plik zmienił się na serwerze od chwili otwarcia.</p>
          <p className="mt-1 text-muted">
            Można wczytać wersję z serwera (Twoje zmiany zostaną odrzucone) albo zapisać swoją wersję mimo to.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={przycisk} onClick={() => void wczytajZSerwera()}>
              Wczytaj wersję z serwera
            </button>
            <button type="button" className={przyciskGlowny} onClick={() => void zapiszObraz(konflikt.etag)}>
              Zapisz mimo to
            </button>
          </div>
        </div>
      )}

      {stan === "blad" && (
        <div role="alert" className="m-4 rounded-xl border border-danger/50 p-3 text-sm">
          {komunikat || "Nie udało się wczytać obrazu."}
        </div>
      )}

      {stan === "gotowy" && wymiary && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 md:flex-row">
          <div className="flex min-h-[220px] min-w-0 flex-1 items-center justify-center rounded-2xl border border-line bg-raised/40 p-2">
            {narzedzie === "maska" && obrazMaski ? (
              <MaskCanvas ref={maska} src={obrazMaski.adres} brush={pedzel} onChange={setMaskaPusta} />
            ) : (
              <div className="inline-block max-w-full touch-none overflow-hidden p-2 select-none">
                <div className="relative">
                  <canvas
                    ref={podglad}
                    role="img"
                    aria-label={`Podgląd obrazu, ${wymiary.szerokosc} na ${wymiary.wysokosc} pikseli`}
                    className="block max-h-[62vh] max-w-full"
                    style={podgladStyl}
                  />
                  {narzedzie === "kadr" && kadr && (
                    <div
                      role="group"
                      tabIndex={0}
                      aria-label={`Ramka kadru ${kadr.szerokosc} na ${kadr.wysokosc} pikseli. Strzałki przesuwają, Shift ze strzałkami zmienia rozmiar.`}
                      className="absolute cursor-move border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] outline-1 outline-black/60 focus-visible:outline-2 focus-visible:outline-accent"
                      style={{
                        left: `${(kadr.x / wymiary.szerokosc) * 100}%`,
                        top: `${(kadr.y / wymiary.wysokosc) * 100}%`,
                        width: `${(kadr.szerokosc / wymiary.szerokosc) * 100}%`,
                        height: `${(kadr.wysokosc / wymiary.wysokosc) * 100}%`,
                      }}
                      onPointerDown={(e) => start(e, "ruch")}
                      onPointerMove={ruch}
                      onPointerUp={koniec}
                      onPointerCancel={koniec}
                      onKeyDown={klawiszeKadru}
                    >
                      {UCHWYTY.map((u) => (
                        <span
                          key={u.id}
                          aria-hidden="true"
                          className={`absolute h-4 w-4 rounded-full border-2 border-white bg-accent-fill ${u.klasa}`}
                          style={{ cursor: u.kursor }}
                          onPointerDown={(e) => start(e, u.id)}
                          onPointerMove={ruch}
                          onPointerUp={koniec}
                          onPointerCancel={koniec}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex w-full shrink-0 flex-col gap-3 md:w-72">
            <p className="text-sm text-muted" aria-label="Wymiary obrazu">
              Wymiary: {wymiary.szerokosc} × {wymiary.wysokosc} px
            </p>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Obrót i odbicie">
              <button type="button" className={przycisk} onClick={() => obroc(3)}>
                Obróć w lewo
              </button>
              <button type="button" className={przycisk} onClick={() => obroc(1)}>
                Obróć w prawo
              </button>
              <button type="button" className={przycisk} onClick={() => odbij(true)}>
                Odbij poziomo
              </button>
              <button type="button" className={przycisk} onClick={() => odbij(false)}>
                Odbij pionowo
              </button>
            </div>

            <div role="radiogroup" aria-label="Narzędzie" className="flex flex-wrap gap-1 rounded-xl border border-line bg-raised/60 p-1">
              {(
                [
                  ["kadr", "Kadr"],
                  ["rozmiar", "Rozmiar"],
                  ["kolory", "Kolory"],
                  ...(naPoprawZNexusem ? ([["maska", "Popraw z Nexusem"]] as const) : []),
                ] as const
              ).map(([wartosc, etykieta]) => (
                <button
                  key={wartosc}
                  type="button"
                  role="radio"
                  aria-checked={narzedzie === wartosc}
                  className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                    narzedzie === wartosc ? "bg-app font-medium text-fg shadow-sm" : "text-muted hover:text-fg"
                  }`}
                  onClick={() => void zmienNarzedzie(wartosc)}
                >
                  {etykieta}
                </button>
              ))}
            </div>

            {narzedzie === "kadr" && (
              <Panel tytul="Kadrowanie">
                <div role="radiogroup" aria-label="Proporcje kadru" className="flex flex-wrap gap-1">
                  {PROPORCJE.map((p) => (
                    <button
                      key={p.wartosc}
                      type="button"
                      role="radio"
                      aria-checked={proporcja === p.wartosc}
                      className={`${przycisk} ${proporcja === p.wartosc ? "border-accent" : ""}`}
                      onClick={() => wybierzProporcje(p.wartosc)}
                    >
                      {p.etykieta}
                    </button>
                  ))}
                </div>
                <p className="text-sm text-muted">{kadr ? `Kadr: ${kadr.szerokosc} × ${kadr.wysokosc} px` : ""}</p>
                <button type="button" className={przyciskGlowny} onClick={zastosujKadr} disabled={!kadr}>
                  Zastosuj kadr
                </button>
              </Panel>
            )}

            {narzedzie === "rozmiar" && (
              <Panel tytul="Zmiana rozmiaru">
                <div className="flex flex-wrap items-end gap-2">
                  <label className="text-sm">
                    <span className="mb-1 block text-muted">Szerokość (px)</span>
                    <input
                      type="number"
                      min={1}
                      className={pole}
                      value={docelowa.szerokosc}
                      onChange={(e) => zmienDocelowa({ szerokosc: Number(e.target.value) })}
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-muted">Wysokość (px)</span>
                    <input
                      type="number"
                      min={1}
                      className={pole}
                      value={docelowa.wysokosc}
                      onChange={(e) => zmienDocelowa({ wysokosc: Number(e.target.value) })}
                    />
                  </label>
                </div>
                <Checkbox checked={zachowajProporcje} onChange={setZachowajProporcje} label="Zachowaj proporcje" />
                <button type="button" className={przyciskGlowny} onClick={zastosujRozmiar}>
                  Zmień rozmiar
                </button>
              </Panel>
            )}

            {narzedzie === "kolory" && (
              <Panel tytul="Jasność i kontrast">
                <label className="text-sm">
                  <span className="mb-1 block">Jasność: {korekta.jasnosc}</span>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    className="w-full"
                    value={korekta.jasnosc}
                    aria-label="Jasność"
                    onChange={(e) => {
                      setKorekta({ ...korekta, jasnosc: Number(e.target.value) });
                      setZmieniony(true);
                    }}
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block">Kontrast: {korekta.kontrast}</span>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    className="w-full"
                    value={korekta.kontrast}
                    aria-label="Kontrast"
                    onChange={(e) => {
                      setKorekta({ ...korekta, kontrast: Number(e.target.value) });
                      setZmieniony(true);
                    }}
                  />
                </label>
                <div className="flex gap-2">
                  <button type="button" className={przycisk} onClick={() => setKorekta(BEZ_KOREKTY)} disabled={!czyKorekta(korekta)}>
                    Wyzeruj
                  </button>
                  <button type="button" className={przyciskGlowny} onClick={zastosujKolory} disabled={!czyKorekta(korekta)}>
                    Zastosuj
                  </button>
                </div>
              </Panel>
            )}

            {narzedzie === "maska" && naPoprawZNexusem && (
              <Panel tytul="Popraw z Nexusem">
                <p className="text-sm text-muted">Zamaluj pędzlem obszar do poprawy, a następnie zleć poprawę Nexusowi.</p>
                <label className="text-sm">
                  <span className="mb-1 block">Pędzel: {pedzel} px</span>
                  <input
                    type="range"
                    min={4}
                    max={120}
                    className="w-full"
                    value={pedzel}
                    aria-label="Rozmiar pędzla"
                    onChange={(e) => setPedzel(Number(e.target.value))}
                  />
                </label>
                <div className="flex gap-2">
                  <button type="button" className={przycisk} onClick={() => maska.current?.clear()} disabled={maskaPusta}>
                    Wyczyść zaznaczenie
                  </button>
                  <button type="button" className={przyciskGlowny} onClick={() => void zleczPoprawe()} disabled={maskaPusta}>
                    Zleć poprawę
                  </button>
                </div>
              </Panel>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default EdytorObrazu;

function Panel({ tytul, children }: { tytul: string; children: ReactNode }) {
  return (
    <section aria-label={tytul} className="flex flex-col gap-3 rounded-2xl border border-line p-3">
      <h3 className="text-sm font-semibold">{tytul}</h3>
      {children}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
