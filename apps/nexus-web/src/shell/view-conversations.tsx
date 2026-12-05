// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/view-conversations.tsx
// Responsibility:   Implements view-conversations.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Widok jednej rozmowy w panelu okna roboczego: nagłówek, wypowiedzi, pole wiadomości, przeciąganie
// plików, dopiski i rozmowa głosowa. Każdy panel z rozmową ma własny egzemplarz (`useRozmowa`), więc dwie
// rozmowy obok siebie mają osobne strumienie, pola wiadomości i załączniki.

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { type AssistantTurn, type ConversationSummary, type FileInfo, type VoiceConfig } from "../api";
import { Composer } from "../components/composer";
import { CloseIcon, Logo, MenuIcon, PaperclipIcon, PlusIcon } from "../components/icons";
import { AssistantMessage, UserMessage } from "../components/turns";
import { BrakKredytow } from "../payments/missing-credits";
import { PasekPlanu } from "../payments/bar-plan";
import { WymaganyPlan } from "../payments/required-plan";
import { NagranieStartu, ograniczonyRuch, ZnakRuchu } from "../motion";
import { VoiceMode } from "../voice/voice-mode";
import { BezPolaczenia } from "./without-connections";
import { CoTuJest } from "./co-tu-is";
import { PasekIncognito, PrzelacznikIncognito } from "./incognito";
import { ArrowRightIcon, PanelIcon } from "./icons";
import type { IndeksPanelu } from "./panels/model";
import { useInfoPanelu } from "./panels/layout-panels";
import { PasekAktualizacji } from "./bar-updates";
import { zPrzeciagania, zPrzeciaganiaChmury } from "./files-to-conversations";
import type { NavEntry } from "./module-nav";
import { displayTurn } from "./turn-display";
import { POLE_WIADOMOSCI, useEscZatrzymaj } from "./use-esc-stop";
import { plikiRozmowy, useRozmowa } from "./use-conversation";

// Podpowiedzi na pustym czacie: krótki tytuł mówi, co z tego będzie, a zdanie pod nim
// jest gotowym poleceniem, które trafia do pola wiadomości. Tytuł to nazwa rezultatu
// („Logo firmy”), nie polecenie dla maszyny – człowiek wybiera wzrokiem po tym, czego
// chce, a nie po czasowniku. Osiem pozycji dotyka ośmiu różnych dziedzin rejestru.
interface Podpowiedz {
  /** Nazwa rezultatu – to, co użytkownik dostanie. */
  tytul: string;
  /** Jedno zdanie o tym, co się wydarzy; ton jak w rozmowie, nie jak w instrukcji. */
  opis: string;
  /** Treść wstawiana do pola wiadomości po kliknięciu. */
  polecenie: string;
}

const SUGGESTIONS: Podpowiedz[] = [
  {
    tytul: "Logo firmy",
    opis: "Znak i nazwa w wersji ciemnej i jasnej, z plikiem do druku.",
    polecenie:
      "Zaprojektuj logo dla mojej firmy – znak i nazwa, w wersji na ciemnym i jasnym tle. " +
      "Przygotuj plik do sieci i osobno do druku.",
  },
  {
    tytul: "Odnowione zdjęcie",
    opis: "Wyblakłe i krzywo zeskanowane wraca do formy.",
    polecenie:
      "To zdjęcie jest wyblakłe i krzywo zeskanowane. Wyprostuj je, popraw kolory " +
      "i przygotuj wersję nadającą się do powiększenia.",
  },
  {
    tytul: "Uporządkowane dokumenty",
    opis: "Jeden plik ze skanami rozdzielony na osobne, nazwane sprawy.",
    polecenie:
      "W tym pliku jest kilka dokumentów zeskanowanych jeden po drugim. Rozdziel je na osobne " +
      "pliki, rozpoznaj tekst i nazwij każdy zgodnie z tym, czego dotyczy.",
  },
  {
    tytul: "Pismo na podstawie akt",
    opis: "Nexus czyta dokumenty i pisze z nich gotowe pismo.",
    polecenie:
      "Przeczytaj te dokumenty i napisz na ich podstawie pismo do ubezpieczyciela. " +
      "Chcę je dostać w Wordzie, gotowe do podpisu.",
  },
  {
    tytul: "Zaległa poczta",
    opis: "Odpowiedzi przygotowane, terminy wpisane do kalendarza.",
    polecenie:
      "Sprawdź, na które wiadomości nie odpisałem w tym tygodniu. Przygotuj odpowiedzi " +
      "do zatwierdzenia, a terminy, które się w nich pojawią, wpisz do kalendarza.",
  },
  {
    tytul: "Notatka ze spotkania",
    opis: "Z nagrania powstają ustalenia i lista zadań.",
    polecenie:
      "Z tego nagrania ze spotkania zrób notatkę: o czym była mowa, co zostało ustalone " +
      "i kto się czym zajmuje.",
  },
  {
    tytul: "Raport ze źródłami",
    opis: "Rzetelna odpowiedź z przypisami, nie luźna opinia.",
    polecenie:
      "Zastanawiam się nad pompą ciepła w domu z lat dziewięćdziesiątych. Sprawdź, czy to ma sens, " +
      "i napisz raport z odnośnikami do źródeł.",
  },
  {
    tytul: "Strona firmy",
    opis: "Wizytówka zbudowana i opublikowana pod Twoim adresem.",
    polecenie:
      "Zrób jednostronicową wizytówkę mojej firmy – kontakt, oferta, zdjęcia – " +
      "i po mojej akceptacji opublikuj ją pod moim adresem.",
  },
  {
    // Serwer ma biblioteki materiałów (tła WebGL, ilustracje, animacje) – podpowiedź
    // pokazuje, że strona nie musi być płaskim prostokątem w jednym kolorze.
    tytul: "Strona, która żyje",
    opis: "Animowane tło, ilustracje i ruch zamiast płaskiego koloru.",
    polecenie:
      "Zrób stronę dla mojej marki z animowanym tłem i ilustracjami – ma wyglądać nowocześnie, " +
      "a nie jak jednokolorowy szablon. Pokaż mi ją, zanim cokolwiek opublikujesz.",
  },
];

/** Uchwyt widoku dla powłoki: wstawianie tekstu i plików do pola wiadomości tej rozmowy. */
export interface UchwytRozmowy {
  /** Identyfikator pokazywanej rozmowy (null – nowa). */
  id: () => string | null;
  /** Dopisuje tekst na końcu pola wiadomości, po pustej linii odstępu. */
  dolacz: (tekst: string) => void;
  /** Zastępuje treść pola wiadomości. */
  ustawTekst: (tekst: string) => void;
  /** Dodaje pliki jako załączniki nowej wiadomości. */
  dodajPliki: (pliki: File[]) => void;
  /** Dołącza pliki z Plików przez identyfikator, bez ponownego wgrania. */
  dodajZPlikow: (pliki: FileInfo[]) => void;
}

/** Wszystko, co widok rozmowy dostaje od powłoki okna. */
export interface OtoczenieRozmowy {
  conversations: ConversationSummary[];
  entries: NavEntry[];
  voiceConfig: VoiceConfig | null;
  /** Panel rozmów jest zwinięty na komputerze. */
  panelZwiniety: boolean;
  przyciskZadan: ReactNode;
  /** Panel z rozmową, w którym trwa rozmowa głosowa (jedna na okno); null – żadna. */
  glos: IndeksPanelu | null;
  uchwyty: MutableRefObject<Array<UchwytRozmowy | null>>;
  /** Panel, który niesie pasek braku połączenia (pierwszy z rozmową albo modułem). */
  panelBezPolaczenia: IndeksPanelu | null;
  /** Panel, który niesie paski rozmowy: aktualizacja i plan (pierwszy z rozmową). */
  panelPaskowCzatu: IndeksPanelu | null;
  /** Panel z rozmową, do którego prowadzi odsyłacz „Przejdź do pola wiadomości” (aktywny albo pierwszy z rozmową). */
  panelOdsylacza: IndeksPanelu | null;
  onNieautoryzowany: () => void;
  onListaZmieniona: () => void;
  /** Rozmowa panelu dostała albo zmieniła identyfikator (pierwsza wiadomość, nieudane wczytanie). */
  onIdRozmowy: (indeks: IndeksPanelu, id: string | null) => void;
  onNowaRozmowa: (indeks: IndeksPanelu) => void;
  onOtworzHistorie: () => void;
  onPokazPanelRozmow: () => void;
  onGlos: (indeks: IndeksPanelu) => void;
  onGlosZamkniety: () => void;
  onPodglad: (plik: FileInfo) => void;
  onZadanieWyslane: () => void;
  onOtworzModul: (id: string) => void;
  onPliki: (indeks: IndeksPanelu, pliki: FileInfo[]) => void;
  /** Widok zarejestrował uchwyt – powłoka może wykonać oczekujące działania na jego polu wiadomości. */
  onUchwyt: () => void;
}

interface Props {
  id: string | null;
  okno: OtoczenieRozmowy;
}

export function WidokRozmowy({ id, okno }: Props) {
  const info = useInfoPanelu();
  const indeks: IndeksPanelu = info?.indeks ?? 0;
  const aktywny = info?.aktywny ?? true;
  const pasekPanelu = info?.pasek ?? false;
  const {
    conversations,
    entries,
    voiceConfig,
    panelZwiniety,
    przyciskZadan,
    glos,
    uchwyty,
    panelBezPolaczenia,
    panelPaskowCzatu,
    panelOdsylacza,
    onNieautoryzowany,
    onListaZmieniona,
    onIdRozmowy,
    onNowaRozmowa,
    onOtworzHistorie,
    onPokazPanelRozmow,
    onGlos,
    onGlosZamkniety,
    onPodglad,
    onZadanieWyslane,
    onOtworzModul,
    onPliki,
    onUchwyt,
  } = okno;

  const rozmowa = useRozmowa({
    onUnauthorized: onNieautoryzowany,
    onListaZmieniona,
    onOpened: (nowe) => onIdRozmowy(indeks, nowe),
  });
  const [dragging, setDragging] = useState(false);
  const [dropped, setDropped] = useState<File[]>([]);
  const [droppedZPlikow, setDroppedZPlikow] = useState<FileInfo[]>([]);
  const [droppedZChmury, setDroppedZChmury] = useState<string[]>([]);
  const [prefill, setPrefill] = useState("");
  const [voiceRunId, setVoiceRunId] = useState<string | null>(null);
  const korzen = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  // Rozmowa panelu podąża za jego zawartością (Sidebar, paleta, adres, „Otwórz obok”).
  const { currentId, open } = rozmowa;
  const currentIdRef = useRef(currentId);
  currentIdRef.current = currentId;
  useEffect(() => {
    if (id === currentId) return;
    open(id);
    stickToBottom.current = true;
    // Otwarcie dotyczy zmiany zawartości panelu, nie każdego przebiegu rozmowy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const turns = rozmowa.detail?.turns ?? [];
  const tytul = conversations.find((rozmowaNaLiscie) => rozmowaNaLiscie.id === currentId)?.title ?? rozmowa.detail?.title ?? "Nowa rozmowa";

  useEffect(() => {
    const element = scroller.current;
    if (!element || !stickToBottom.current) return;
    // Przy pustej rozmowie przewinięcie do dołu ucinałoby powitanie i podpowiedzi –
    // na ekranie 720 px znikał cały nagłówek. Do dołu wracamy dopiero z wypowiedziami.
    if (!(rozmowa.detail?.turns ?? []).length) {
      element.scrollTop = 0;
      return;
    }
    element.scrollTop = element.scrollHeight;
  }, [rozmowa.detail]);

  // Esc zatrzymuje pracującego agenta (DESIGN_SYSTEM, sekcja „Zasady projektowe”). Warunek zatrzymania
  // jest funkcją czystą w `useEscZatrzymaj`, więc da się go sprawdzić testem bez powłoki.
  // Przy dwóch rozmowach Esc dotyczy tej z fokusem, a bez fokusu – rozmowy panelu aktywnego.
  useEscZatrzymaj(rozmowa.activeRun !== null, rozmowa.stop, korzen, aktywny);

  // Pliki rozmowy dla strzałek podglądu w panelu pliku.
  const pliki = useMemo(() => plikiRozmowy(turns), [turns]);
  const kluczPlikow = pliki.map((plik) => plik.id).join("|");
  useEffect(() => {
    onPliki(indeks, pliki);
    // Zmiana kolejności lub składu plików, nie tożsamość tablicy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indeks, kluczPlikow]);

  // Uchwyt dla powłoki: tekst i pliki z zewnątrz (paleta, „Dołącz do rozmowy”, udostępnianie).
  useEffect(() => {
    const uchwyt: UchwytRozmowy = {
      id: () => currentIdRef.current,
      dolacz: (tekst) => {
        const pole = korzen.current?.querySelector<HTMLTextAreaElement>(POLE_WIADOMOSCI);
        const biezacy = pole?.value.trimEnd() ?? "";
        setPrefill(biezacy ? `${biezacy}\n\n${tekst}` : tekst);
      },
      ustawTekst: setPrefill,
      dodajPliki: setDropped,
      dodajZPlikow: setDroppedZPlikow,
    };
    uchwyty.current[indeks] = uchwyt;
    onUchwyt();
    return () => {
      if (uchwyty.current[indeks] === uchwyt) uchwyty.current[indeks] = null;
    };
    // Uchwyt zależy od miejsca panelu; `onUchwyt` powłoka tworzy z tych samych referencji przy każdym renderze.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indeks, uchwyty]);

  // Starsze wiadomości wchodzą nad wczytane: widok zostaje w tym samym miejscu, zamiast skakać na dół.
  const pokazWczesniejsze = async () => {
    const element = scroller.current;
    const odDolu = element ? element.scrollHeight - element.scrollTop : 0;
    stickToBottom.current = false;
    await rozmowa.wczytajWczesniejsze();
    requestAnimationFrame(() => {
      if (element) element.scrollTop = element.scrollHeight - odDolu;
    });
  };

  const wyslij = async (text: string, files: FileInfo[], voice = false): Promise<boolean> => {
    const runId = await rozmowa.send(text, files, voice);
    if (!runId) return false;
    if (voice) setVoiceRunId(runId);
    stickToBottom.current = true;
    onZadanieWyslane();
    return true;
  };

  // Zajęta rozmowa nie blokuje głosu: rozmowa głosowa rusza w nowej rozmowie tego panelu, a tamto
  // zadanie pracuje dalej (widać je w pasku bocznym i w „Zadaniach w toku”).
  const glosTutaj = glos === indeks;
  const glosRozpoczety = useRef(false);
  useEffect(() => {
    if (!glosTutaj) {
      glosRozpoczety.current = false;
      return;
    }
    if (glosRozpoczety.current) return;
    glosRozpoczety.current = true;
    if (rozmowa.activeRun) onNowaRozmowa(indeks);
    // Start głosu następuje raz na otwarcie.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glosTutaj]);

  const voiceTurn = voiceRunId
    ? turns.find((turn): turn is AssistantTurn => turn.type === "assistant" && turn.run_id === voiceRunId)
    : undefined;
  const voiceReply = voiceTurn
    ? voiceTurn.items.map((item) => (item.kind === "text" ? item.text : "")).filter(Boolean).join("\n")
    : "";
  const voiceDone = !voiceTurn || (voiceTurn.status !== "running" && voiceTurn.status !== "queued");

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const zPlikow = zPrzeciagania(event.dataTransfer);
    if (zPlikow) {
      setDroppedZPlikow(zPlikow);
      return;
    }
    const zChmury = zPrzeciaganiaChmury(event.dataTransfer);
    if (zChmury) {
      setDroppedZChmury(zChmury);
      return;
    }
    const files = Array.from(event.dataTransfer.files);
    if (files.length) setDropped(files);
  };

  const zamknijGlos = useCallback(() => {
    setVoiceRunId(null);
    onGlosZamkniety();
  }, [onGlosZamkniety]);

  // Na kartach widać jeden panel, więc paski niesie panel aktywny.
  const karty = info?.karty ?? false;
  const paski = karty ? aktywny : panelPaskowCzatu === indeks;
  const pasekBrakuPolaczenia = karty ? aktywny : panelBezPolaczenia === indeks;

  return (
    <div
      ref={korzen}
      // Cel odsyłacza „Przejdź do pola wiadomości”.
      id={panelOdsylacza === indeks ? "widok-rozmowy" : undefined}
      tabIndex={-1}
      data-widok-rozmowy
      className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-app outline-none"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragging(false);
      }}
      onDrop={onDrop}
    >
      {pasekPanelu ? (
        // Nazwę rozmowy niesie pasek panelu; nagłówek zostaje dla czytników ekranu.
        <h1 className="sr-only">{tytul}</h1>
      ) : (
        <header className="safe-top titlebar-drag sticky top-0 z-10 flex items-center gap-2 border-b border-line/60 bg-app/85 px-3 py-2 backdrop-blur md:border-transparent">
          <button type="button" className="icon-btn md:hidden" onClick={onOtworzHistorie} aria-label="Historia rozmów">
            <MenuIcon />
          </button>
          {/* Powrót panelu rozmów: bez tego przycisku zwinięcie byłoby pułapką – rozmowy nie dałoby się
              otworzyć inaczej niż z adresu. */}
          {panelZwiniety && (
            <button
              type="button"
              className="icon-btn z-etykieta hidden md:inline-grid"
              data-etykieta="Pokaż panel rozmów"
              onClick={onPokazPanelRozmow}
              aria-label="Pokaż panel rozmów"
            >
              <PanelIcon size={18} />
            </button>
          )}
          <h1 className="min-w-0 flex-1 truncate text-[15px] font-medium">{tytul}</h1>
          <span className="md:hidden">{przyciskZadan}</span>
          <button type="button" className="icon-btn md:hidden" onClick={() => onNowaRozmowa(indeks)} aria-label="Nowa rozmowa">
            <PlusIcon />
          </button>
        </header>
      )}
      {pasekBrakuPolaczenia && <BezPolaczenia />}
      {/* Tryb incognito oznacza każdy panel z taką rozmową, niezależnie od tego, który niesie pozostałe paski. */}
      {rozmowa.incognito && (
        <PasekIncognito
          bezczynnoscMin={rozmowa.detail?.incognito_bezczynnosc_min}
          zajety={rozmowa.przelaczaIncognito}
          onZakoncz={() => void rozmowa.zakonczIncognito()}
        />
      )}
      {paski && <PasekAktualizacji />}
      {paski && <PasekPlanu />}
      <div
        className="min-h-0 flex-1 overflow-y-auto"
        ref={scroller}
        onScroll={(event) => {
          const element = event.currentTarget;
          stickToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 120;
        }}
      >
        <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-10 md:px-6">
          {turns.length === 0 ? (
            <div className="flex min-h-[calc(100dvh-320px)] animate-rise flex-col items-center justify-center py-8 text-center">
              {/* Znak w spoczynku oddycha, więc pusty ekran pokazuje, że aplikacja żyje;
                przy ograniczonym ruchu zostaje ten sam znak bez animacji. */}
              {ograniczonyRuch() ? (
                <Logo size={56} className="mb-5 rounded-2xl shadow-lg shadow-accent/20" />
              ) : (
                <ZnakRuchu moment="spoczynek" rozmiar={64} className="mb-4" />
              )}
              <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">W czym mogę pomóc?</h2>
              <p className="mt-2 max-w-md text-muted">
                Opisz zadanie i dodaj pliki – dokumenty, zdjęcia, PDF, nagrania. Nexus dobierze narzędzia, wykona pracę
                i odda gotowy wynik.
              </p>
              {/* Tryb wybiera się przed pierwszą wiadomością: nowa rozmowa albo pusta rozmowa incognito. */}
              {(rozmowa.currentId === null || rozmowa.incognito) && (
                <PrzelacznikIncognito
                  wlaczony={rozmowa.incognito}
                  zajety={rozmowa.przelaczaIncognito}
                  onZmiana={(wlacz) => (wlacz ? rozmowa.zacznijIncognito() : rozmowa.zakonczIncognito())}
                />
              )}
              {/* Trzy formy, nie osiem jednakowych kafli: dwie pierwsze propozycje są kartami z opisem –
                to one mają zaczepić wzrok; reszta to jednowierszowe podpowiedzi, bo wystarczy do nich
                sama nazwa rezultatu. Na telefonie karty zostają, a podpowiedzi zwijają się do czterech:
                kafle mają podpowiadać, a nie zasłaniać drogi do pola wiadomości. */}
              <div className="mt-8 grid w-full gap-2.5 sm:grid-cols-2">
                {SUGGESTIONS.slice(0, 2).map((podpowiedz, indeksPodpowiedzi) => (
                  <button
                    key={podpowiedz.tytul}
                    type="button"
                    // Karty wchodzą kaskadą i unoszą się pod kursorem – to jedyne
                    // elementy na pustym ekranie, więc martwe wyglądają na atrapę.
                    // `flex flex-col` zamiast domyślnego układu przycisku: bez tego krótszy opis był
                    // wyśrodkowany w pionie i tytuły dwóch kart obok siebie stały na różnej wysokości.
                    className="ui-nacisk group animate-rise flex flex-col items-start rounded-2xl border border-line bg-raised/40 px-4 py-4 text-left transition-[background-color,border-color,transform] duration-(--duration-base) hover:-translate-y-0.5 hover:border-accent/50 hover:bg-raised"
                    style={{ animationDelay: `calc(var(--stagger-step) * ${indeksPodpowiedzi})` }}
                    onClick={() => setPrefill(podpowiedz.polecenie)}
                  >
                    <span className="flex items-center gap-1.5 font-heading text-base font-semibold tracking-tight text-fg">
                      {podpowiedz.tytul}
                      <ArrowRightIcon
                        size={15}
                        className="shrink-0 -translate-x-1 text-accent opacity-0 transition-[opacity,transform] duration-(--duration-base) group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                      />
                    </span>
                    <span className="mt-1.5 block text-[13px] leading-relaxed text-muted">{podpowiedz.opis}</span>
                  </button>
                ))}
              </div>
              <div className="mt-3 flex w-full flex-wrap justify-center gap-2">
                {SUGGESTIONS.slice(2).map((podpowiedz, indeksPodpowiedzi) => (
                  <button
                    key={podpowiedz.tytul}
                    type="button"
                    title={podpowiedz.opis}
                    className={`ui-nacisk animate-rise rounded-full border border-line px-3.5 py-1.5 text-[13px] text-muted transition-colors duration-(--duration-base) hover:border-line-strong hover:bg-raised hover:text-fg ${
                      indeksPodpowiedzi >= 4 ? "hidden sm:inline-flex" : ""
                    }`}
                    style={{ animationDelay: `calc(var(--stagger-step) * ${indeksPodpowiedzi + 2})` }}
                    onClick={() => setPrefill(podpowiedz.polecenie)}
                  >
                    {podpowiedz.tytul}
                  </button>
                ))}
              </div>
              <p className="mt-6 hidden text-sm text-subtle sm:block">
                Naciśnij <kbd className="rounded-sm border border-line px-1.5 py-0.5 font-mono text-xs">Ctrl</kbd>{" "}
                <kbd className="rounded-sm border border-line px-1.5 py-0.5 font-mono text-xs">K</kbd>, aby otworzyć paletę poleceń.
              </p>
              {/* Jednorazowa karta powitalna: jeden egzemplarz na okno, w panelu z paskami rozmowy. */}
              {paski && <CoTuJest entries={entries} onOpenModule={onOtworzModul} />}
            </div>
          ) : (
            <div className="space-y-7">
              {rozmowa.detail?.historia?.ma_wiecej && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    disabled={rozmowa.wczytujeHistorie}
                    onClick={() => void pokazWczesniejsze()}
                    className="ui-nacisk rounded-full border border-line px-3.5 py-1.5 text-[13px] text-muted transition-colors duration-(--duration-base) hover:border-line-strong hover:bg-raised hover:text-fg disabled:opacity-60"
                  >
                    {rozmowa.wczytujeHistorie ? "Wczytuję wcześniejsze wiadomości…" : "Pokaż wcześniejsze wiadomości"}
                  </button>
                </div>
              )}
              {turns.map((turn, index) =>
                turn.type === "user" ? (
                  <UserMessage key={`u${turn.id}`} turn={displayTurn(turn)} onPreview={onPodglad} />
                ) : (
                  <AssistantMessage
                    key={`a${turn.run_id ?? index}-${index}`}
                    turn={turn}
                    onPreview={onPodglad}
                    ostatnia={index === turns.length - 1}
                  />
                ),
              )}
            </div>
          )}
        </div>
      </div>
      <div className="safe-bottom relative mx-auto w-full max-w-3xl px-3 md:px-6">
        {rozmowa.wymaganyPlan ? (
          <div className="absolute inset-x-3 bottom-full mb-2 md:inset-x-6">
            <WymaganyPlan
              komunikat={rozmowa.error}
              plany={rozmowa.wymaganyPlan}
              onZamknij={() => {
                rozmowa.setWymaganyPlan("");
                rozmowa.setError("");
              }}
            />
          </div>
        ) : rozmowa.brakKredytow ? (
          <div className="absolute inset-x-3 bottom-full mb-2 md:inset-x-6">
            <BrakKredytow
              komunikat={rozmowa.error}
              onZamknij={() => {
                rozmowa.setBrakKredytow(false);
                rozmowa.setError("");
              }}
            />
          </div>
        ) : (
          rozmowa.error && (
            <div
              role="alert"
              onClick={() => rozmowa.setError("")}
              className="absolute inset-x-3 bottom-full mb-2 flex cursor-pointer items-center gap-3 rounded-xl border border-danger/40 bg-danger-soft px-4 py-2.5 text-sm text-danger shadow-lg md:inset-x-6"
            >
              {/* Niepowodzenie ma w pakiecie ruchu własne ujęcie (moment-blad). */}
              {!ograniczonyRuch() && <NagranieStartu nazwa="moment-blad" className="size-6 shrink-0 object-contain" />}
              <span className="min-w-0 flex-1">{rozmowa.error}</span>
              {/* Zamknięcie kliknięciem w pasek jest wygodne myszą, a klawiatura i czytnik ekranu
                potrzebują prawdziwego `button`: trafia w kolejność tabulacji i działa
                tabulatorem, Enterem i spacją. */}
              <button
                type="button"
                aria-label="Zamknij komunikat"
                className="-mr-1 shrink-0 rounded-lg px-2 py-1 text-danger/80 transition-colors hover:bg-danger/10 hover:text-danger"
                onClick={(zdarzenie) => {
                  zdarzenie.stopPropagation();
                  rozmowa.setError("");
                }}
              >
                <CloseIcon size={16} />
              </button>
            </div>
          )
        )}
        <Composer
          conversationId={rozmowa.currentId}
          panel={indeks}
          running={rozmowa.activeRun !== null}
          onSend={wyslij}
          onStop={rozmowa.stop}
          droppedFiles={dropped}
          onDroppedConsumed={() => setDropped([])}
          droppedExisting={droppedZPlikow}
          onDroppedExistingConsumed={() => setDroppedZPlikow([])}
          droppedCloud={droppedZChmury}
          onDroppedCloudConsumed={() => setDroppedZChmury([])}
          prefill={prefill}
          onPrefillConsumed={() => setPrefill("")}
          onVoice={voiceConfig?.available ? () => onGlos(indeks) : undefined}
        />
        {/* Przy wysokości okna poniżej 480 px (powiększenie 200 %) każdy wiersz jest cenny: zastrzeżenie znika. */}
        <div className="py-1.5 text-center text-xs text-muted [@media(max-height:480px)]:hidden">
          Danaco Nexus może się pomylić. Wyniki warto sprawdzić przed użyciem.
        </div>
      </div>
      {dragging && (
        <div className="pointer-events-none absolute inset-3 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-accent bg-accent-soft/90 text-lg font-medium text-accent">
          {/* Spinacz przy pełnym ruchu podskakuje; ujęcie z pakietu byłoby w nakładce 128 × 80 px
            nieczytelne. */}
          <PaperclipIcon size={32} className={ograniczonyRuch() ? undefined : "animate-bounce"} />
          Upuść pliki, aby je dodać
        </div>
      )}
      {/* Rozmowa głosowa zakrywa całe okno; panel ma własny kontekst układu, więc nakładka idzie do `body`. */}
      {glosTutaj &&
        voiceConfig &&
        createPortal(
          <VoiceMode
            config={voiceConfig}
            replyText={voiceReply}
            replyDone={voiceDone}
            onSend={(text) => wyslij(text, [], true)}
            onClose={zamknijGlos}
          />,
          document.body,
        )}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
