// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/shell/workspace.tsx
// Responsibility:   Implements workspace.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Powłoka zalogowanej aplikacji: nawigacja modułów, okno robocze z jednym albo dwoma panelami
// (rozmowa, moduł, plik, terminal, podgląd strony), historia rozmów, rozmowa głosowa i zadania
// w toku (wiele sesji naraz).
//
// Układ paneli (`shell/panels`) jest źródłem prawdy o tym, co widać; adres (`/c/<uuid>?obok=…`,
// `/m/<id>`) go opisuje i odtwarza. Każdy panel z rozmową ma własny stan (`WidokRozmowy`).

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, ApiError, type FileInfo, type VoiceConfig } from "../api";
import { Logo } from "../components/icons";
import { OknoPodgladu } from "../components/window-preview";
import { Sidebar } from "../components/sidebar";
import { PanelSesjiKodu } from "../modules/code/panel-session-code";
import { findModule, MODULES } from "../modules/registry";
import { takeSharedContent } from "../share";
import { Button } from "../ui";
import { ObszarOgloszen } from "../ui/area-announcements";
import { przySmianiePreferencji } from "../preferences";
import { applyTheme, nextTheme, storedTheme, ustawMotyw, type ThemeChoice } from "../theme";
import { unlockAudio } from "../voice/player";
import { PrzejscieWidoku } from "../motion";
import { useNieprzeczytaneNowosci } from "../nowosci";
import { BezPolaczenia } from "./without-connections";
import { EkranWylogowania } from "./screen-logout";
import { PanelIcon, SplitIcon, TerminalIcon } from "./icons";
import { BottomBar, NavRail, navEntries, type AkcjaOkna } from "./module-nav";
import { SKROT_PODZIALU_OKNA } from "./commands";
import { Paleta } from "./palette";
import { DostawcaPaneli, type OtwieraniePaneli, type ZalacznikDoRozmowy } from "./panels/context-panels";
import {
  reduktorUkladu,
  tazSamaZawartosc,
  type AkcjaUkladu,
  type IndeksPanelu,
  type UkladPaneli as StanUkladu,
  type ZawartoscPanelu,
  type ZrodloPliku,
} from "./panels/model";
import { UkladPaneli, useInfoPanelu } from "./panels/layout-panels";
import { odczytajUklad, useSkrotyPaneli, useUkladPaneli, zapomnijUklad } from "./panels/use-layout-panels";
import type { RenderyZawartosci } from "./panels/content-panel-view";
import { wgrajZalacznik } from "./attachment-to-conversations";
import { adresZUkladu, indeksGlownegoPanelu, routePath, SCIEZKA, ukladZTrasy, type Route } from "./route";
import { startApi } from "./start-api";
import { TasksButton, TasksPanel, powiadomienieOZadaniu, useActiveTasks } from "./tasks-panel";
import { Toasts, type Toast } from "./toasts";
import { useListaRozmow } from "./use-chat";
import { POLE_WIADOMOSCI } from "./use-esc-stop";
import { WidokRozmowy, type OtoczenieRozmowy, type UchwytRozmowy } from "./view-conversations";
import { ZDARZENIE_PLIKI_DO_ROZMOWY, zZdarzenia } from "./files-to-conversations";

interface Props {
  username: string;
  cloudUrl: string;
  route: Route;
  navigate: (path: string, replace?: boolean) => void;
  onLoggedOut: () => void;
}

const NOWA_ROZMOWA: ZawartoscPanelu = { rodzaj: "rozmowa", id: null };

/** Panel z rozmową albo modułem – zawartość, którą opisuje adres i którą wybiera pasek modułów. */
const jestTrescia = (z: ZawartoscPanelu | undefined): boolean => z?.rodzaj === "rozmowa" || z?.rodzaj === "modul";
const jestPrzypietym = (z: ZawartoscPanelu | undefined): boolean => z?.rodzaj === "plik" && z.przypiety === true;
const inny = (indeks: IndeksPanelu): IndeksPanelu => (indeks === 0 ? 1 : 0);
const czyRozmowa = (z: ZawartoscPanelu | undefined): z is Extract<ZawartoscPanelu, { rodzaj: "rozmowa" }> => z?.rodzaj === "rozmowa";
const NIC: FileInfo[] = [];

/** Dwa panele jako karty (okno węższe niż 1024 px): widać jeden. */
const czyKarty = (): boolean => typeof window !== "undefined" && window.innerWidth < 1024;

/**
 * Panel, który pasek modułów, paleta i pasek boczny traktują jako „tutaj”: aktywny, a gdy jest to
 * plik, terminal albo podgląd strony – sąsiedni z rozmową lub modułem.
 */
function indeksTresci(u: StanUkladu): IndeksPanelu {
  if (u.panele.length === 1 || jestTrescia(u.panele[u.aktywny])) return u.aktywny;
  return jestTrescia(u.panele[inny(u.aktywny)]) ? inny(u.aktywny) : u.aktywny;
}

/** Adres modułu bywa aliasem („/m/chmura” zamiast „/m/cloud”); głos nie jest modułem, tylko nakładką. */
function zawartoscZAdresu(z: ZawartoscPanelu): ZawartoscPanelu {
  if (z.rodzaj !== "modul") return z;
  if (z.modul === "glos") return NOWA_ROZMOWA;
  return { rodzaj: "modul", modul: findModule(z.modul)?.id ?? z.modul };
}

/** Układ opisany adresem; nieznany moduł obok jest pomijany, nieznany moduł główny pokazuje planszę „niedostępny”. */
function ukladZAdresu(route: Route): StanUkladu | null {
  const uklad = ukladZTrasy(route);
  if (!uklad) return null;
  const glowny = zawartoscZAdresu(uklad.panele[0]);
  const drugi = uklad.panele[1];
  const drugiZnany = drugi && (drugi.rodzaj !== "modul" || (drugi.modul !== "glos" && findModule(drugi.modul) !== undefined));
  return { ...uklad, panele: drugi && drugiZnany ? [glowny, zawartoscZAdresu(drugi)] : [glowny] };
}

/**
 * Układ przy starcie: adres wygrywa; zapisany układ służy tylko wtedy, gdy opisuje ten sam adres
 * (kolejność, proporcja i panele bez adresu – plik, terminal – wracają po przeładowaniu).
 */
function ukladPoczatkowy(route: Route): StanUkladu | null {
  const zAdresu = ukladZAdresu(route);
  const zapis = odczytajUklad();
  if (!zAdresu) return zapis;
  if (zapis && adresZUkladu(zapis) === adresZUkladu(zAdresu)) return zapis;
  return zAdresu;
}

/** Zawartość, do której ma trafić podmiana: przypięty plik zostaje, gdy jest inny panel. */
function celPodmiany(uklad: StanUkladu, cel: IndeksPanelu): { indeks: IndeksPanelu; wymus: boolean } {
  if (!jestPrzypietym(uklad.panele[cel])) return { indeks: cel, wymus: false };
  const drugi = inny(cel);
  if (uklad.panele.length === 2 && !jestPrzypietym(uklad.panele[drugi])) return { indeks: drugi, wymus: false };
  return { indeks: cel, wymus: true };
}

interface Oczekujace {
  indeks: IndeksPanelu;
  wykonaj: (uchwyt: UchwytRozmowy) => void;
}

export function Workspace({ username, cloudUrl, route, navigate, onLoggedOut }: Props) {
  const [theme, setTheme] = useState<ThemeChoice>(storedTheme());
  // Jedna droga zmiany motywu (menu konta, paleta, Ustawienia): zapis na koncie i zastosowanie.
  const zmienMotyw = useCallback((wybor: ThemeChoice) => {
    setTheme(wybor);
    void ustawMotyw(wybor);
  }, []);
  // Motyw zapisany gdzie indziej (Ustawienia, wczytanie preferencji konta) dochodzi tu zdarzeniem.
  useEffect(() => przySmianiePreferencji((dane) => setTheme(dane.motyw)), []);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Pytanie o wydanie zadajemy raz, tutaj: pasek modułów jest w drzewie dwa razy (bok na komputerze, dół na telefonie).
  const noweZmiany = useNieprzeczytaneNowosci();
  // Wyjście z aplikacji ma swoje ujęcie w pakiecie ruchu; bez niego kliknięcie „Wyloguj”
  // gasiło okno w tej samej klatce i wyglądało jak awaria, a nie jak zamknięcie sesji.
  const [wylogowanie, setWylogowanie] = useState(false);
  // Zwinięcie panelu rozmów na komputerze. Wybór zostaje między sesjami: kto raz
  // zdecydował, że chce szersze okno rozmowy, nie ma go ustawiać przy każdym wejściu.
  const [panelZwiniety, setPanelZwiniety] = useState(() => {
    try {
      return localStorage.getItem("nexus-panel-zwiniety") === "1";
    } catch {
      return false;
    }
  });
  const zwinPanel = useCallback((zwiniety: boolean) => {
    setPanelZwiniety(zwiniety);
    try {
      localStorage.setItem("nexus-panel-zwiniety", zwiniety ? "1" : "0");
    } catch {
      // Zablokowane dane witryny – wybór działa w tej sesji i tyle.
    }
  }, []);
  // Dwa panele w oknie 1024–1279 px zwijają panel rozmów bez zmiany zapisanego wyboru.
  const [zwinietyPrzezUklad, setZwinietyPrzezUklad] = useState(false);
  const [preview, setPreview] = useState<FileInfo | null>(null);
  const [voiceConfig, setVoiceConfig] = useState<VoiceConfig | null>(null);
  // Rozmowa głosowa jest jedna na okno; trwa w panelu, w którym ją włączono.
  const [glos, setGlos] = useState<IndeksPanelu | null>(null);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [plikiPaneli, setPlikiPaneli] = useState<[FileInfo[], FileInfo[]]>([[], []]);
  const uchwyty = useRef<Array<UchwytRozmowy | null>>([null, null]);
  const kolejka = useRef<Oczekujace[]>([]);

  const pokazBlad = useCallback(
    (tekst: string) =>
      setToasts((items) => [...items, { id: `blad-${Date.now()}`, title: "Nie udało się", body: tekst, wariant: "blad" }]),
    [],
  );
  const lista = useListaRozmow({ onUnauthorized: onLoggedOut, onBlad: pokazBlad });
  const { refreshList } = lista;

  // --- Układ paneli ---

  const [poczatkowy] = useState(() => ukladPoczatkowy(route));
  const panele = useUkladPaneli(NOWA_ROZMOWA, poczatkowy);
  const { uklad } = panele;
  const rozdziel = panele.dispatch;
  const ukladRef = useRef(uklad);
  ukladRef.current = uklad;
  const dwa = uklad.panele.length === 2;

  // Panel zachowuje stan (pole wiadomości, załączniki, śledzone zadanie), dopóki jego miejsce niesie tę
  // samą zawartość; zamiana paneli i nowa zawartość dostają nowy znacznik, więc nic nie przecieka między rozmowami.
  const znaczniki = useRef<[number, number]>([1, 2]);
  const licznikZnacznikow = useRef(2);
  const dispatchUkladu = useCallback(
    (akcja: AkcjaUkladu) => {
      const biezacy = ukladRef.current;
      if (akcja.typ === "zamien" && biezacy.panele.length === 2) {
        znaczniki.current = [znaczniki.current[1], znaczniki.current[0]];
      } else if (akcja.typ === "zamknij" && biezacy.panele.length === 2) {
        znaczniki.current = [znaczniki.current[akcja.indeks === 0 ? 1 : 0], znaczniki.current[1]];
      } else if (akcja.typ === "otworz-obok" && biezacy.panele.length === 1) {
        znaczniki.current = [znaczniki.current[0], ++licznikZnacznikow.current];
      } else if (akcja.typ === "zastap") {
        znaczniki.current = [++licznikZnacznikow.current, ++licznikZnacznikow.current];
      }
      ukladRef.current = reduktorUkladu(biezacy, akcja);
      rozdziel(akcja);
    },
    [rozdziel],
  );

  /** Wykonuje akcję układu i, gdy zmienia adres, zapisuje go w historii (`wypchnij`) albo w miejscu. */
  const zastosuj = useCallback(
    (akcja: AkcjaUkladu, wypchnij: boolean) => {
      const poprzedni = adresZUkladu(ukladRef.current);
      dispatchUkladu(akcja);
      const adres = adresZUkladu(ukladRef.current);
      if (adres && adres !== poprzedni) navigate(adres, !wypchnij);
    },
    [dispatchUkladu, navigate],
  );

  const aktywna = uklad.panele[uklad.aktywny];
  const celTresci = useCallback((): IndeksPanelu => indeksTresci(ukladRef.current), []);
  const glownaTresc = uklad.panele[indeksTresci(uklad)];
  const activeId = glownaTresc?.rodzaj === "modul" ? glownaTresc.modul : "chat";
  // Klucz przejścia widoku zmienia się tylko przy zmianie widoku w jednym panelu. Podział okna
  // i powrót do jednego panelu nie odmontowują panelu, który zostaje (stan modułu, pole wiadomości).
  const kluczWidoku = useRef({ licznik: 0, id: activeId, dwa });
  const poprzedniWidok = kluczWidoku.current;
  if (poprzedniWidok.id !== activeId || poprzedniWidok.dwa !== dwa) {
    const zmianaWJednym = !dwa && !poprzedniWidok.dwa;
    kluczWidoku.current = { licznik: poprzedniWidok.licznik + (zmianaWJednym ? 1 : 0), id: activeId, dwa };
  }
  const idAktywnejRozmowy = czyRozmowa(glownaTresc) ? glownaTresc.id : null;
  const otwarteRozmowy = uklad.panele.flatMap((z) => (czyRozmowa(z) && z.id ? [z.id] : []));
  const pokazSidebar = uklad.panele.some(czyRozmowa);
  const ostatniaRozmowa = useRef<string | null>(null);
  if (idAktywnejRozmowy) ostatniaRozmowa.current = idAktywnejRozmowy;
  else if (!ostatniaRozmowa.current) ostatniaRozmowa.current = otwarteRozmowy[0] ?? null;

  const znajdz = useCallback((z: ZawartoscPanelu): IndeksPanelu | null => {
    if (z.rodzaj === "rozmowa" && !z.id) return null;
    const u = ukladRef.current;
    const i = u.panele.findIndex((p) => tazSamaZawartosc(p, z));
    return i < 0 ? null : (i as IndeksPanelu);
  }, []);

  /** Podmienia zawartość panelu `cel` (zawartość już otwarta w oknie dostaje tylko fokus). */
  const otworzW = useCallback(
    (zawartosc: ZawartoscPanelu, cel: IndeksPanelu) => {
      const gdzie = znajdz(zawartosc);
      if (gdzie !== null) {
        // Ten sam plik z innym przypięciem: przełącznik „Przypnij/Odepnij” panelu.
        if (zawartosc.rodzaj === "plik" && jestPrzypietym(ukladRef.current.panele[gdzie]) !== jestPrzypietym(zawartosc)) {
          zastosuj({ typ: "przypnij", indeks: gdzie, przypiety: jestPrzypietym(zawartosc) }, false);
        }
        if (gdzie !== ukladRef.current.aktywny) zastosuj({ typ: "przenies-fokus", cel: gdzie }, false);
        return;
      }
      // Przypięty plik zastępuje przypięty panel (przejście między wynikami w tym panelu).
      if (jestPrzypietym(zawartosc) && jestPrzypietym(ukladRef.current.panele[cel])) {
        zastosuj({ typ: "podmien-zawartosc", indeks: cel, zawartosc, wymus: true }, true);
        return;
      }
      const { indeks, wymus } = celPodmiany(ukladRef.current, cel);
      zastosuj({ typ: "podmien-zawartosc", indeks, zawartosc, wymus }, true);
    },
    [znajdz, zastosuj],
  );

  const otworzTutaj = useCallback((zawartosc: ZawartoscPanelu) => otworzW(zawartosc, ukladRef.current.aktywny), [otworzW]);

  const otworzObok = useCallback(
    (zawartosc: ZawartoscPanelu) => {
      const gdzie = znajdz(zawartosc);
      const u = ukladRef.current;
      if (gdzie !== null) {
        if (gdzie !== u.aktywny) zastosuj({ typ: "przenies-fokus", cel: gdzie }, false);
        return;
      }
      if (u.panele.length === 2 && jestPrzypietym(u.panele[inny(u.aktywny)])) {
        // Drugi panel trzyma przypięty plik: zawartość zastępuje panel aktywny.
        otworzW(zawartosc, u.aktywny);
        return;
      }
      zastosuj({ typ: "otworz-obok", zawartosc }, true);
    },
    [znajdz, zastosuj, otworzW],
  );

  const otworzRozmowe = useCallback(
    (id: string) => {
      setSidebarOpen(false);
      otworzW({ rodzaj: "rozmowa", id }, celTresci());
    },
    [otworzW, celTresci],
  );
  const otworzRozmoweObok = useCallback(
    (id: string) => {
      setSidebarOpen(false);
      otworzObok({ rodzaj: "rozmowa", id });
    },
    [otworzObok],
  );
  const otworzModul = useCallback((id: string) => otworzTutaj({ rodzaj: "modul", modul: id }), [otworzTutaj]);

  /** Wykonuje zlecone działania na uchwytach paneli, które już są; reszta czeka na rejestrację uchwytu. */
  const oproznijKolejke = useCallback(() => {
    kolejka.current = kolejka.current.filter((wpis) => {
      const uchwyt = uchwyty.current[wpis.indeks];
      if (!uchwyt) return true;
      wpis.wykonaj(uchwyt);
      return false;
    });
  }, []);
  /** Zleca działanie na uchwycie rozmowy panelu; wykona się, gdy panel z rozmową ma już uchwyt. */
  const zlec = useCallback(
    (indeks: IndeksPanelu, wykonaj: (uchwyt: UchwytRozmowy) => void) => {
      kolejka.current.push({ indeks, wykonaj });
      oproznijKolejke();
    },
    [oproznijKolejke],
  );

  /** Panel rozmowy dla tekstu z zewnątrz: aktywny, sąsiedni albo – bez żadnego – aktywny z ostatnią rozmową. */
  const panelRozmowyDlaTekstu = useCallback((): IndeksPanelu => {
    const u = ukladRef.current;
    if (czyRozmowa(u.panele[u.aktywny])) return u.aktywny;
    if (u.panele.length === 2 && czyRozmowa(u.panele[inny(u.aktywny)])) return inny(u.aktywny);
    const { indeks } = celPodmiany(u, u.aktywny);
    zastosuj({ typ: "podmien-zawartosc", indeks, zawartosc: { rodzaj: "rozmowa", id: ostatniaRozmowa.current }, wymus: false }, true);
    return indeks;
  }, [zastosuj]);

  const wstawTekst = useCallback(
    (tekst: string) => {
      const indeks = panelRozmowyDlaTekstu();
      zlec(indeks, (uchwyt) => uchwyt.ustawTekst(tekst));
    },
    [panelRozmowyDlaTekstu, zlec],
  );

  const dolaczDoRozmowy = useCallback(
    (tekst: string, _zrodlo?: ZrodloPliku, zalacznik?: ZalacznikDoRozmowy) => {
      const u = ukladRef.current;
      let indeks: IndeksPanelu;
      if (czyRozmowa(u.panele[u.aktywny])) indeks = u.aktywny;
      else if (u.panele.length === 2 && czyRozmowa(u.panele[inny(u.aktywny)])) indeks = inny(u.aktywny);
      else {
        // Brak panelu z rozmową: nowa rozmowa otwiera się obok.
        otworzObok(NOWA_ROZMOWA);
        indeks = ukladRef.current.aktywny;
      }
      zlec(indeks, (uchwyt) => uchwyt.dolacz(tekst));
      if (!zalacznik) return;
      // Obraz (zrzut podglądu, wycinek elementu) idzie do rozmowy jako plik; błąd wgrania nie gubi tekstu.
      void wgrajZalacznik(zalacznik).then(
        (plik) => zlec(indeks, (uchwyt) => uchwyt.dodajZPlikow([plik])),
        (blad: unknown) =>
          pokazBlad(
            `Nie udało się dołączyć obrazu do rozmowy${blad instanceof Error && blad.message ? ` (${blad.message})` : ""}. Opis trafił do pola wiadomości.`,
          ),
      );
    },
    [otworzObok, zlec, pokazBlad],
  );

  // Pliki z modułu Pliki („Użyj w rozmowie”): trafiają do pola wiadomości rozmowy tak jak tekst
  // z „Dołącz do rozmowy”; odebrane zdarzenie jest anulowane, żeby moduł nie pokazywał zastępczego komunikatu.
  useEffect(() => {
    const odbierz = (zdarzenie: Event) => {
      const pliki = zZdarzenia(zdarzenie);
      if (!pliki) return;
      zdarzenie.preventDefault();
      const u = ukladRef.current;
      let indeks: IndeksPanelu;
      if (czyRozmowa(u.panele[u.aktywny])) indeks = u.aktywny;
      else if (u.panele.length === 2 && czyRozmowa(u.panele[inny(u.aktywny)])) indeks = inny(u.aktywny);
      else {
        otworzObok(NOWA_ROZMOWA);
        indeks = ukladRef.current.aktywny;
      }
      zlec(indeks, (uchwyt) => uchwyt.dodajZPlikow(pliki));
    };
    window.addEventListener(ZDARZENIE_PLIKI_DO_ROZMOWY, odbierz);
    return () => window.removeEventListener(ZDARZENIE_PLIKI_DO_ROZMOWY, odbierz);
  }, [otworzObok, zlec]);

  // Pliki rozmowy dla strzałek podglądu: rozmowa panelu aktywnego, a gdy aktywny nie jest rozmową – sąsiednia.
  const zrodloWynikow = czyRozmowa(aktywna) ? uklad.aktywny : dwa && czyRozmowa(uklad.panele[inny(uklad.aktywny)]) ? inny(uklad.aktywny) : null;
  const wynikiRozmowy = zrodloWynikow === null ? NIC : plikiPaneli[zrodloWynikow];
  const kontrakt = useMemo<OtwieraniePaneli>(
    () => ({ otworzObok, otworzTutaj, dolaczDoRozmowy, wynikiRozmowy, otwartePanele: uklad.panele }),
    [otworzObok, otworzTutaj, dolaczDoRozmowy, wynikiRozmowy, uklad.panele],
  );

  // Skróty okna z panelami: Ctrl+\ dzieli okno, Ctrl+Alt+←/→ przenosi fokus między panelami.
  const podzielOkno = useCallback(() => {
    if (ukladRef.current.panele.length === 1) otworzObok(NOWA_ROZMOWA);
    else zastosuj({ typ: "przenies-fokus", cel: inny(ukladRef.current.aktywny) }, false);
  }, [otworzObok, zastosuj]);
  const otworzTerminal = useCallback(() => otworzObok({ rodzaj: "terminal" }), [otworzObok]);
  // Menu konta z tymi działaniami jest w pasku rozmów, ukrytym, gdy żaden panel nie ma rozmowy.
  const akcjeOkna = useMemo<AkcjaOkna[]>(
    () =>
      pokazSidebar
        ? []
        : [
            { id: "podziel-okno", label: "Podziel okno", description: "Druga rozmowa obok", icon: SplitIcon, shortcut: SKROT_PODZIALU_OKNA, onSelect: podzielOkno },
            { id: "terminal", label: "Terminal", description: "Powłoka w drugim panelu okna", icon: TerminalIcon, onSelect: otworzTerminal },
          ],
    [pokazSidebar, podzielOkno, otworzTerminal],
  );
  useSkrotyPaneli({ podziel: podzielOkno, fokus: panele.przeniesFokus });

  // --- Adres i układ ---

  const trasaNaAdres = route.view === "chat" || route.view === "module";
  const adresTrasy = trasaNaAdres ? routePath(route) : null;
  const trasaGlosu = route.view === "module" && route.moduleId === "glos";
  const adresUkladu = adresZUkladu(uklad);

  // Adres zmieniony z zewnątrz („wstecz”, powiadomienie, odsyłacz) dochodzi do układu: adres z `?obok=`
  // zastępuje oba panele, adres bez niego – panel główny.
  useEffect(() => {
    if (!trasaNaAdres || trasaGlosu) return;
    const cel = ukladZAdresu(route);
    if (!cel) return;
    const u = ukladRef.current;
    if (adresZUkladu(cel) === adresZUkladu(u)) return;
    if (cel.panele.length === 2) {
      dispatchUkladu({ typ: "zastap", uklad: { ...cel, proporcja: u.proporcja, aktywny: u.aktywny } });
      return;
    }
    const glowny = indeksGlownegoPanelu(u) ?? u.aktywny;
    dispatchUkladu({ typ: "podmien-zawartosc", indeks: glowny, zawartosc: cel.panele[0], wymus: true });
    setSidebarOpen(false);
    // Reakcja na zmianę adresu, nie na każdy przebieg okna.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adresTrasy]);

  // Układ zmieniony w oknie (otwarcie rozmowy, zamiana paneli, nowa rozmowa po pierwszej wiadomości)
  // zapisuje się w adresie bez nowego wpisu w historii.
  useEffect(() => {
    if (!adresUkladu || trasaGlosu) return;
    if (adresUkladu !== adresTrasy) navigate(adresUkladu, true);
    // Adres podąża za układem tylko po jego zmianie.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adresUkladu]);

  // --- Lista rozmów, zadania, głos ---

  const { tasks, refresh: refreshTasks } = useActiveTasks(true, (finished) => {
    refreshList();
    const u = ukladRef.current;
    const widoczne = new Set(
      u.panele.flatMap((z, i) => (czyRozmowa(z) && z.id && (i === u.aktywny || u.panele.length === 1 || !czyKarty()) ? [z.id] : [])),
    );
    const background = finished.filter((task) => !widoczne.has(task.conversation_id));
    if (!background.length) return;
    // Tytuł dymka wynika ze stanu zadania: anulowane nie ma udawać zakończonego powodzeniem.
    void Promise.all(
      background.map(async (task) => {
        const status = await startApi.runStatus(task.run_id).then((odpowiedz) => odpowiedz.status).catch(() => null);
        return powiadomienieOZadaniu(task, status, otworzRozmowe);
      }),
    ).then((dymki) => setToasts((items) => [...items, ...dymki]));
  });

  useEffect(() => {
    refreshList();
    api
      .voiceConfig()
      .then(setVoiceConfig)
      .catch(() => setVoiceConfig(null));
    // Jednorazowo przy wejściu do okna.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Motyw „systemowy” podąża za zmianą ustawień urządzenia.
  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia?.("(prefers-color-scheme: light)");
    const onChange = () => applyTheme("system");
    media?.addEventListener("change", onChange);
    return () => media?.removeEventListener("change", onChange);
  }, [theme]);

  // Pliki udostępnione z innej aplikacji trafiają do nowej wiadomości w panelu aktywnym.
  useEffect(() => {
    takeSharedContent()
      .then((shared) => {
        if (!shared) return;
        const { indeks, wymus } = celPodmiany(ukladRef.current, celTresci());
        zastosuj({ typ: "podmien-zawartosc", indeks, zawartosc: NOWA_ROZMOWA, wymus }, false);
        zlec(indeks, (uchwyt) => {
          if (shared.files.length) uchwyt.dodajPliki(shared.files);
          if (shared.text) uchwyt.ustawTekst(shared.text);
        });
      })
      .catch(lista.handleError);
    // Jednorazowo przy wejściu do okna.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wylogowanie z Nexusa kończy też sesję w Nexus Home: po ekranie wylogowania przeglądarka idzie
  // pod adres wylogowania Home, który wraca na stronę produktu.
  // `null`: wylogowanie się nie udało i sesja na serwerze trwa.
  const wylogowanieHome = useRef<Promise<string | null>>(Promise.resolve(""));
  const wyloguj = useCallback(() => {
    setWylogowanie(true);
    wylogowanieHome.current = api
      .logout()
      .then((wynik) => wynik.wyloguj)
      .catch((awaria) => (awaria instanceof ApiError && awaria.status === 401 ? "" : null));
  }, []);
  const poWylogowaniu = useCallback(() => {
    void wylogowanieHome.current.then((adres) => {
      if (adres === null) {
        setWylogowanie(false);
        pokazBlad("Nie udało się wylogować — sprawdź połączenie i spróbuj ponownie.");
        return;
      }
      zapomnijUklad();
      if (adres) window.location.assign(adres);
      else onLoggedOut();
    });
  }, [onLoggedOut, pokazBlad]);

  const dismissToast = useCallback((id: string) => setToasts((items) => items.filter((item) => item.id !== id)), []);

  /** Nowa rozmowa w danym panelu (przycisk „+” w nagłówku panelu, pasek boczny, paleta). */
  const nowaRozmowaW = useCallback(
    (indeks: IndeksPanelu) => {
      setSidebarOpen(false);
      const { indeks: cel, wymus } = celPodmiany(ukladRef.current, indeks);
      zastosuj({ typ: "podmien-zawartosc", indeks: cel, zawartosc: NOWA_ROZMOWA, wymus }, true);
    },
    [zastosuj],
  );

  /** Nowa rozmowa z gotowym zdaniem w polu wiadomości (moduł „Możliwości”). */
  const openChat = useCallback(
    (tekst?: string) => {
      const { indeks, wymus } = celPodmiany(ukladRef.current, ukladRef.current.aktywny);
      zastosuj({ typ: "podmien-zawartosc", indeks, zawartosc: NOWA_ROZMOWA, wymus }, true);
      if (tekst) zlec(indeks, (uchwyt) => uchwyt.ustawTekst(tekst));
    },
    [zastosuj, zlec],
  );

  const startVoice = useCallback(
    (zadany?: IndeksPanelu) => {
      if (!voiceConfig?.available) {
        pokazBlad("Rozmowa głosowa jest niedostępna – serwer nie ma skonfigurowanych modeli mowy.");
        return;
      }
      unlockAudio();
      const u = ukladRef.current;
      let indeks = zadany;
      if (indeks === undefined) {
        if (czyRozmowa(u.panele[u.aktywny])) indeks = u.aktywny;
        else if (u.panele.length === 2 && czyRozmowa(u.panele[inny(u.aktywny)])) indeks = inny(u.aktywny);
        else {
          const cel = celPodmiany(u, u.aktywny);
          zastosuj(
            { typ: "podmien-zawartosc", indeks: cel.indeks, zawartosc: { rodzaj: "rozmowa", id: ostatniaRozmowa.current }, wymus: cel.wymus },
            true,
          );
          indeks = cel.indeks;
        }
      }
      if (u.panele.length === 2 && u.aktywny !== indeks) zastosuj({ typ: "przenies-fokus", cel: indeks }, false);
      setGlos(indeks);
    },
    [voiceConfig, pokazBlad, zastosuj],
  );
  const zamknijGlos = useCallback(() => setGlos(null), []);

  // Głos nie przetrwa zmiany zawartości panelu, w którym trwa.
  useEffect(() => {
    if (glos !== null && !czyRozmowa(uklad.panele[glos])) setGlos(null);
  }, [uklad, glos]);

  // Adres /m/glos nie jest modułem rejestru, tylko nakładką otwieraną z paska. Wejście pod ten adres
  // (zakładka, odświeżenie) ma otworzyć rozmowę głosową, a nie ekran „moduł niedostępny”.
  useEffect(() => {
    if (!trasaGlosu) return;
    // Dopóki nie wiadomo, czy głos jest dostępny, nie wyrokujemy: ustawienia jeszcze się pobierają,
    // a czerwony komunikat o braku modeli mowy pojawiłby się także przy działającym głosie.
    if (voiceConfig === null) return;
    navigate(adresZUkladu(ukladRef.current) ?? SCIEZKA.czat, true);
    startVoice();
    // Uruchamiane przy wejściu pod adres modułu głosu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trasaGlosu, voiceConfig]);

  const selectEntry = (id: string) => {
    if (id === "glos") {
      startVoice();
      return;
    }
    if (id === "chat") {
      if (!czyRozmowa(ukladRef.current.panele[ukladRef.current.aktywny])) otworzTutaj({ rodzaj: "rozmowa", id: ostatniaRozmowa.current });
    } else {
      otworzModul(id);
    }
  };

  // Rozmowa usunięta na liście znika z paneli: panel dostaje nową rozmowę.
  const usunRozmowe = (id: string) => {
    void lista.remove(id).then((usunieta) => {
      if (!usunieta) return;
      ukladRef.current.panele.forEach((z, i) => {
        if (czyRozmowa(z) && z.id === id) {
          zastosuj({ typ: "podmien-zawartosc", indeks: i as IndeksPanelu, zawartosc: { ...z, id: null }, wymus: true }, false);
        }
      });
    });
  };

  const entries = navEntries(MODULES);
  const module = activeId === "chat" ? undefined : findModule(activeId);
  // Tytuł okna mówi, co jest na ekranie: przy zainstalowanej aplikacji to tytuł w przełączniku okien
  // systemu, a przy kilku kartach – jedyny sposób odróżnienia ich od siebie. Nazwy modułów mieszkają
  // w rejestrze, którego nie wolno wciągać do `App.tsx` (import jest `eager`), więc tytuł ustawia powłoka.
  const tytulRozmowy = idAktywnejRozmowy ? lista.conversations.find((r) => r.id === idAktywnejRozmowy)?.title : undefined;
  const nazwaEkranu = module?.label ?? tytulRozmowy ?? "";
  useEffect(() => {
    document.title = nazwaEkranu ? `${nazwaEkranu} – Danaco Nexus` : "Danaco Nexus";
  }, [nazwaEkranu]);

  const przyciskZadan = <TasksButton tasks={tasks} onClick={() => setTasksOpen(true)} />;

  // Paski okna niesie pierwszy panel z rozmową albo modułem; pasek rozmowy – pierwszy z rozmową.
  const panelBezPolaczenia = ([0, 1] as const).find((i) => jestTrescia(uklad.panele[i])) ?? null;
  const panelPaskowCzatu = ([0, 1] as const).find((i) => czyRozmowa(uklad.panele[i])) ?? null;

  const panelOdsylacza = czyRozmowa(aktywna) ? uklad.aktywny : panelPaskowCzatu;
  // Odsyłacz do pola wiadomości ma cel widoczny: na kartach tylko wtedy, gdy panel aktywny jest rozmową.
  const odsylaczDoPola = czyRozmowa(aktywna) || (dwa && !czyKarty() && panelOdsylacza !== null);

  const okno: OtoczenieRozmowy = {
    conversations: lista.conversations,
    entries,
    voiceConfig,
    panelZwiniety,
    przyciskZadan,
    glos,
    uchwyty,
    panelBezPolaczenia,
    panelPaskowCzatu,
    panelOdsylacza,
    onNieautoryzowany: onLoggedOut,
    onListaZmieniona: refreshList,
    onIdRozmowy: (indeks, id) => {
      const z = ukladRef.current.panele[indeks];
      if (!czyRozmowa(z) || z.id === id) return;
      zastosuj({ typ: "podmien-zawartosc", indeks, zawartosc: { ...z, id }, wymus: true }, false);
    },
    onNowaRozmowa: nowaRozmowaW,
    onOtworzHistorie: () => setSidebarOpen(true),
    onPokazPanelRozmow: () => zwinPanel(false),
    onGlos: startVoice,
    onGlosZamkniety: zamknijGlos,
    onPodglad: setPreview,
    onZadanieWyslane: () => void refreshTasks(),
    onOtworzModul: otworzModul,
    onPliki: (indeks, pliki) =>
      setPlikiPaneli((biezace) => {
        const kopia: [FileInfo[], FileInfo[]] = [biezace[0], biezace[1]];
        kopia[indeks] = pliki;
        return kopia;
      }),
    onUchwyt: oproznijKolejke,
  };

  const rendery: RenderyZawartosci = {
    rozmowa: (z) =>
      z.tryb === "code" && z.projekt ? (
        <PanelSesjiKodu zawartosc={z} openConversation={otworzRozmowe} />
      ) : (
        <PanelRozmowy id={z.id} okno={okno} znaczniki={znaczniki} />
      ),
    modul: (z) => (
      <PanelModulu
        idModulu={z.modul}
        przyciskZadan={przyciskZadan}
        panelBezPolaczenia={panelBezPolaczenia}
        openConversation={otworzRozmowe}
        openModule={otworzModul}
        openChat={openChat}
        onWroc={() => otworzTutaj({ rodzaj: "rozmowa", id: ostatniaRozmowa.current })}
      />
    ),
  };

  const nazwaPanelu = (z: ZawartoscPanelu): string | undefined => {
    if (z.rodzaj === "rozmowa" && !(z.tryb === "code" && z.projekt)) {
      return (z.id && lista.conversations.find((r) => r.id === z.id)?.title) || "Nowa rozmowa";
    }
    if (z.rodzaj === "modul") return findModule(z.modul)?.label;
    return undefined;
  };

  // Wyjście z aplikacji: ujęcie zamknięcia sesji zamiast natychmiastowego skoku na logowanie.
  if (wylogowanie) return <EkranWylogowania onKoniec={poWylogowaniu} />;

  const zwinietyLacznie = panelZwiniety || zwinietyPrzezUklad;

  return (
    <DostawcaPaneli value={kontrakt}>
      <div className="flex h-full flex-col overflow-hidden md:flex-row">
        {/* Bez tego odsyłacza klawiatura przechodzi przez kilkanaście pozycji nawigacji
          i całą historię rozmów, zanim dojdzie do treści (WCAG 2.2, 2.4.1). */}
        <a
          href="#tresc-aplikacji"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-(--z-toast) focus:rounded-md focus:bg-accent-fill focus:px-4 focus:py-2 focus:text-on-accent"
        >
          Przejdź do treści
        </a>
        {/* W widoku rozmowy treść to długa lista wypowiedzi – drugi odsyłacz prowadzi od razu do pola wiadomości. */}
        {odsylaczDoPola && (
          <a
            href="#widok-rozmowy"
            onClick={(zdarzenie) => {
              zdarzenie.preventDefault();
              (
                document.querySelector<HTMLElement>(`[data-panel][data-aktywny] ${POLE_WIADOMOSCI}`) ??
                document.querySelector<HTMLElement>(POLE_WIADOMOSCI)
              )?.focus();
            }}
            className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-(--z-toast) focus:rounded-md focus:bg-accent-fill focus:px-4 focus:py-2 focus:text-on-accent"
          >
            Przejdź do pola wiadomości
          </a>
        )}
        <NavRail
          entries={entries}
          activeId={activeId}
          onSelect={selectEntry}
          railFooter={<TasksButton variant="rail" tasks={tasks} onClick={() => setTasksOpen(true)} />}
          noweZmiany={noweZmiany}
          akcjeOkna={akcjeOkna}
        />
        <ObszarOgloszen />
        {/* Przejście między modułami: ujęcie bierze sam podmieniany obszar, więc pasek modułów
          zostaje nieruchomy. Klucz nie zmienia się przy podziale okna ani przy zmianie zawartości
          jednego z dwóch paneli, więc drugi panel nie jest odmontowywany. */}
        <PrzejscieWidoku
          klucz={`widok-${kluczWidoku.current.licznik}`}
          id="tresc-aplikacji"
          tabIndex={-1}
          className="flex min-h-0 min-w-0 flex-1"
          klasaWnetrza="flex min-h-0 min-w-0 flex-1"
        >
          {pokazSidebar && (
            <Sidebar
              conversations={lista.conversations}
              maWiecejRozmow={lista.maWiecej}
              onWiecejRozmow={lista.wczytajWiecej}
              currentId={idAktywnejRozmowy}
              username={username}
              cloudUrl={cloudUrl}
              open={sidebarOpen}
              theme={theme}
              onTheme={zmienMotyw}
              onSelect={otworzRozmowe}
              onOtworzObok={otworzRozmoweObok}
              onNew={() => nowaRozmowaW(celTresci())}
              onRename={(id, title) => void lista.rename(id, title)}
              onDelete={usunRozmowe}
              onLogout={wyloguj}
              onClose={() => setSidebarOpen(false)}
              onZwin={() => zwinPanel(true)}
              zwiniety={zwinietyLacznie}
              onUstawienia={() => otworzModul("ustawienia")}
              onDostep={() => otworzModul("platnosci")}
              onPodzielOkno={podzielOkno}
              onTerminal={otworzTerminal}
            />
          )}
          <main className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-app">
            <UkladPaneli
              uklad={uklad}
              dispatch={dispatchUkladu}
              rendery={rendery}
              nazwa={nazwaPanelu}
              naZwinieciePaneluRozmow={setZwinietyPrzezUklad}
              naPoczatkuPaska={
                panelZwiniety && !zwinietyPrzezUklad ? (
                  <button
                    type="button"
                    className="icon-btn z-etykieta"
                    data-etykieta="Pokaż panel rozmów"
                    onClick={() => zwinPanel(false)}
                    aria-label="Pokaż panel rozmów"
                  >
                    <PanelIcon size={18} />
                  </button>
                ) : undefined
              }
            />
          </main>
        </PrzejscieWidoku>
        <BottomBar entries={entries} activeId={activeId} onSelect={selectEntry} noweZmiany={noweZmiany} akcjeOkna={akcjeOkna} />
        {preview && <OknoPodgladu file={preview} onClose={() => setPreview(null)} />}
        {tasksOpen && (
          <TasksPanel
            tasks={tasks}
            currentConversation={idAktywnejRozmowy}
            otwarte={otwarteRozmowy}
            onOpen={otworzRozmowe}
            onOtworzObok={otworzRozmoweObok}
            onClose={() => setTasksOpen(false)}
            onChanged={() => void refreshTasks()}
          />
        )}
        <Paleta
          entries={entries}
          conversations={lista.conversations}
          onSelectEntry={selectEntry}
          onOpenConversation={(id) => otworzTutaj({ rodzaj: "rozmowa", id })}
          onOtworzRozmoweObok={otworzRozmoweObok}
          onNewConversation={() => nowaRozmowaW(ukladRef.current.aktywny)}
          onPodzielOkno={podzielOkno}
          onOtworzTerminal={otworzTerminal}
          onToggleTheme={() => zmienMotyw(nextTheme(theme))}
          onLogout={wyloguj}
          onKomunikat={pokazBlad}
          onAsk={wstawTekst}
        />
        <Toasts toasts={toasts} onDismiss={dismissToast} />
      </div>
    </DostawcaPaneli>
  );
}

/** Rozmowa w panelu: znacznik miejsca panelu odmontowuje widok przy zamianie paneli i nowej zawartości. */
function PanelRozmowy({
  id,
  okno,
  znaczniki,
}: {
  id: string | null;
  okno: OtoczenieRozmowy;
  znaczniki: { current: [number, number] };
}) {
  const info = useInfoPanelu();
  return <WidokRozmowy key={znaczniki.current[info?.indeks ?? 0]} id={id} okno={okno} />;
}

interface PanelModuluProps {
  idModulu: string;
  przyciskZadan: ReactNode;
  panelBezPolaczenia: IndeksPanelu | null;
  openConversation: (id: string) => void;
  openModule: (id: string) => void;
  openChat: (prefill?: string) => void;
  onWroc: () => void;
}

/** Strona modułu jako zawartość panelu okna (adres /m/<id>). */
function PanelModulu({ idModulu, przyciskZadan, panelBezPolaczenia, openConversation, openModule, openChat, onWroc }: PanelModuluProps) {
  const info = useInfoPanelu();
  const module = findModule(idModulu);
  const pasekBrakuPolaczenia = info?.karty ? info.aktywny : panelBezPolaczenia === (info?.indeks ?? 0);
  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-app">
      <header className="safe-top flex items-center gap-2 border-b border-line/60 px-3 py-2 md:hidden">
        <Logo size={24} className="rounded-md" />
        {/* Bez nazwy modułu: rysuje ją sam moduł (nagłówek) i dolny pasek. Powtórzona w górnym pasku
            padała dwa razy (np. „Obrazy” w pasku i w nagłówku modułu), a czytnik ekranu ogłaszał
            tę samą nazwę podwójnie – jedna nazwa na moduł. */}
        <span className="min-w-0 flex-1" />
        {przyciskZadan}
      </header>
      {/* Ten sam pasek co nad czatem: brak sieci widać w każdym module, nie tylko w rozmowie. */}
      {pasekBrakuPolaczenia && <BezPolaczenia />}
      {/* `overflow-y-auto`: zabezpieczenie domyślne – moduł bez własnego przewijania nie ucina treści. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {module ? (
          <module.Page openConversation={openConversation} openModule={openModule} openChat={openChat} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            {/* Nagłówek pierwszego stopnia, bo tu nie ma strony modułu, która by go niosła:
              bez niego `/m/<nieznany>` nie miał widocznego `h1`, więc czytnik ekranu nie miał od czego zacząć. */}
            <h1 className="text-xl font-semibold">Ten moduł nie jest dostępny</h1>
            <p className="max-w-sm text-sm text-muted">Moduł „{idModulu}” nie jest zainstalowany w tej wersji Nexusa.</p>
            <Button variant="primary" onClick={onWroc}>
              Wróć do czatu
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
