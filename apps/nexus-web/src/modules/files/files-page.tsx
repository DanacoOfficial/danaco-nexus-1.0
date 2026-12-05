// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/files/files-page.tsx
// Responsibility:   Implements files-page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Przestrzeń plików konta: katalogi i projekty użytkownika, wyszukiwarka, filtry rodzaju,
// lista i siatka z miniaturami, działania zbiorcze i podgląd z edycją.
//
// Jedno miejsce zamiast osobnych ekranów „chmura” i „baza wiedzy”. Pliki wgrane przez
// użytkownika i wytworzone przez agenta leżą obok siebie; układ wyznacza użytkownik.
// Katalog jest etykietą, a nie pudełkiem – jego usunięcie nie zabiera treści.

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { ApiError } from "../../api";
import { PlusIcon } from "../../components/icons";
import { describe } from "../_office/http";
import { EmptyState, ErrorBanner, Loading, useConfirm, useToast, useZapytaj } from "../_office/ui";
import { FolderIcon } from "../_office/icons";
import { ArrowDownIcon, ArrowUpIcon, Button, Checkbox, IconButton, Input, Select, SearchIcon, type MenuEntry } from "../../ui";
import type { ModulePageProps } from "../registry";
import {
  pobierzUrl,
  pobierzZip,
  plikiApi,
  RODZAJE,
  wgrajPlik,
  type Katalog,
  type PlikPrzestrzeni,
  type Przestrzen,
  type RodzajTresci,
} from "./api";
import { IkonaListy, IkonaSiatki } from "./icons";
import { KatalogiBoczne, KatalogiPrzelacznik, NIEUPORZADKOWANE, WSZYSTKIE } from "./directories-panel";
import { PodgladOkno } from "./preview-window";
import { DOMYSLNE_SORTOWANIE, KLUCZE_SORTOWANIA, nazwaPliku, sortuj, type KluczSortowania, type Sortowanie } from "./sorting";
import { WidokPlikow, type Widok } from "./view-files";

const KLUCZ_WIDOKU = "nexus.pliki.widok";
const KLUCZ_SORTOWANIA = "nexus.pliki.sortowanie";
const BEZ_KATALOGU = "__bez__";

/** Zdarzenie dla powłoki: dołączenie plików do rozmowy w drugim panelu (anulowalne, patrz `do-g2.md`). */
export const ZDARZENIE_DO_ROZMOWY = "nexus:pliki-do-rozmowy";

function odczytaj<T>(klucz: string, zamien: (surowe: string) => T | null): T | null {
  try {
    const surowe = window.localStorage.getItem(klucz);
    return surowe ? zamien(surowe) : null;
  } catch {
    return null;
  }
}

function zapamietaj(klucz: string, wartosc: string): void {
  try {
    window.localStorage.setItem(klucz, wartosc);
  } catch {
    /* pamięć przeglądarki bywa zablokowana – wybór obowiązuje do końca sesji */
  }
}

function czytajSortowanie(surowe: string): Sortowanie | null {
  const dane = JSON.parse(surowe) as Partial<Sortowanie>;
  return KLUCZE_SORTOWANIA.some((klucz) => klucz.id === dane.klucz) && typeof dane.malejaco === "boolean" ? (dane as Sortowanie) : null;
}

/** Liczba plików z poprawną odmianą: 1 plik, 2 pliki, 5 plików. */
export function liczbaPlikow(ile: number): string {
  const reszta10 = ile % 10;
  const reszta100 = ile % 100;
  const forma = ile === 1 ? "plik" : reszta10 >= 2 && reszta10 <= 4 && (reszta100 < 12 || reszta100 > 14) ? "pliki" : "plików";
  return `${ile} ${forma}`;
}

function idZAdresu(): string | null {
  try {
    return new URLSearchParams(window.location.search).get("plik");
  } catch {
    return null;
  }
}

export function PlikiPage(_props: Partial<ModulePageProps> = {}) {
  const [katalogi, setKatalogi] = useState<Katalog[] | null>(null);
  const [wybrany, setWybrany] = useState<string>(WSZYSTKIE);
  const [rodzaj, setRodzaj] = useState<RodzajTresci>("");
  const [szukane, setSzukane] = useState("");
  const [pliki, setPliki] = useState<PlikPrzestrzeni[] | null>(null);
  const [przestrzen, setPrzestrzen] = useState<Przestrzen | null>(null);
  const [zaznaczone, setZaznaczone] = useState<Set<string>>(new Set());
  const [widok, setWidok] = useState<Widok>(
    () => odczytaj<Widok>(KLUCZ_WIDOKU, (s) => (s === "siatka" || s === "lista" ? s : null)) ?? "lista",
  );
  const [sortowanie, setSortowanie] = useState<Sortowanie>(() => odczytaj(KLUCZ_SORTOWANIA, czytajSortowanie) ?? DOMYSLNE_SORTOWANIE);
  const [podglad, setPodglad] = useState<PlikPrzestrzeni | null>(null);
  const [wersje, setWersje] = useState<Record<string, string>>({});
  const [wyrozniony, setWyrozniony] = useState<string | null>(idZAdresu);
  const [nadOknem, setNadOknem] = useState(false);
  const [zajety, setZajety] = useState(false);
  const [blad, setBlad] = useState("");
  // Nieudane wczytanie listy to stan błędu, a nie pustka: „Tu jeszcze nic nie ma” przy braku sieci
  // sugerowało, że pliki zniknęły.
  const [bladListy, setBladListy] = useState(false);
  const [potwierdz, oknoPotwierdzenia] = useConfirm();
  const [zapytaj, oknoPytania] = useZapytaj();
  const [powiadom, powiadomienie] = useToast();
  const wysylka = useRef<HTMLInputElement>(null);

  const wczytajKatalogi = useCallback(() => {
    plikiApi
      .katalogi()
      .then(setKatalogi)
      .catch((awaria) => setBlad(describe(awaria)));
  }, []);

  // Odpowiedź na starszy filtr, która przyjdzie po nowszej, nie nadpisuje listy.
  const ostatnieZapytanie = useRef(0);
  const wczytajPliki = useCallback(() => {
    const numer = ++ostatnieZapytanie.current;
    plikiApi
      .zawartosc({
        katalog_id: wybrany === WSZYSTKIE || wybrany === NIEUPORZADKOWANE ? undefined : wybrany,
        bez_katalogu: wybrany === NIEUPORZADKOWANE,
        rodzaj,
        q: szukane.trim(),
      })
      .then((wynik) => {
        if (numer !== ostatnieZapytanie.current) return;
        setPliki(wynik.pliki);
        setPrzestrzen(wynik.przestrzen);
        setBladListy(false);
        // Zaznaczenie nie przeżywa zniknięcia pliku z listy (usunięcie, przeniesienie, filtr).
        const obecne = new Set(wynik.pliki.map((plik) => plik.id));
        setZaznaczone((poprzednie) => {
          const zostaje = [...poprzednie].filter((id) => obecne.has(id));
          return zostaje.length === poprzednie.size ? poprzednie : new Set(zostaje);
        });
      })
      .catch((awaria) => {
        if (numer !== ostatnieZapytanie.current) return;
        setBladListy(true);
        setBlad(describe(awaria));
      });
  }, [wybrany, rodzaj, szukane]);

  useEffect(wczytajKatalogi, [wczytajKatalogi]);
  // Wyszukiwanie czeka na przerwę w pisaniu – inaczej każde naciśnięcie klawisza pyta serwer.
  useEffect(() => {
    const opoznienie = window.setTimeout(wczytajPliki, szukane ? 250 : 0);
    return () => window.clearTimeout(opoznienie);
  }, [wczytajPliki, szukane]);

  // Adres `/m/pliki?plik=<id>` („Pokaż w Plikach”): otwiera podgląd i zaznacza wiersz.
  // Moduł nie dostaje adresu we właściwościach, więc odczytuje go z okna – przy wejściu i po zmianie historii.
  useEffect(() => {
    const zmiana = () => setWyrozniony(idZAdresu());
    window.addEventListener("popstate", zmiana);
    return () => window.removeEventListener("popstate", zmiana);
  }, []);
  const otwartyZAdresu = useRef<string | null>(null);
  useEffect(() => {
    if (!wyrozniony || !pliki || otwartyZAdresu.current === wyrozniony) return;
    otwartyZAdresu.current = wyrozniony;
    const plik = pliki.find((pozycja) => pozycja.id === wyrozniony);
    if (plik) {
      setPodglad(plik);
      return;
    }
    // Lista oddaje tylko najnowsze pliki (i tylko z bieżącego filtra), więc starszy plik z odnośnika
    // pobieramy wprost; dopiero 404 oznacza, że go nie ma.
    const szukany = wyrozniony;
    plikiApi
      .opis(szukany)
      .then(setPodglad)
      .catch((awaria) =>
        setBlad(
          awaria instanceof ApiError && awaria.status === 404
            ? "Nie znaleziono pliku wskazanego w adresie. Mógł zostać usunięty."
            : describe(awaria),
        ),
      );
  }, [wyrozniony, pliki]);

  const zmienWidok = (nowy: Widok) => {
    setWidok(nowy);
    zapamietaj(KLUCZ_WIDOKU, nowy);
  };
  const zmienSortowanie = (nowe: Sortowanie) => {
    setSortowanie(nowe);
    zapamietaj(KLUCZ_SORTOWANIA, JSON.stringify(nowe));
  };

  const odswiez = () => {
    wczytajKatalogi();
    wczytajPliki();
  };

  const nowyKatalog = async (rodzajKatalogu: "katalog" | "projekt") => {
    const nazwa = await zapytaj({
      tytul: rodzajKatalogu === "projekt" ? "Nowy projekt" : "Nowy katalog",
      etykieta: rodzajKatalogu === "projekt" ? "Nazwa projektu" : "Nazwa katalogu",
      potwierdz: "Utwórz",
    });
    if (!nazwa) return;
    try {
      const utworzony = await plikiApi.utworzKatalog({ nazwa, rodzaj: rodzajKatalogu });
      wczytajKatalogi();
      setWybrany(utworzony.id);
    } catch (awaria) {
      setBlad(describe(awaria));
    }
  };

  const zmienNazweKatalogu = async (katalog: Katalog) => {
    const nazwa = await zapytaj({ tytul: "Zmień nazwę katalogu", etykieta: "Nowa nazwa", wartosc: katalog.nazwa, potwierdz: "Zmień" });
    if (!nazwa || nazwa === katalog.nazwa) return;
    try {
      await plikiApi.zmienKatalog(katalog.id, { nazwa });
      wczytajKatalogi();
    } catch (awaria) {
      setBlad(describe(awaria));
    }
  };

  const usunKatalog = async (katalog: Katalog) => {
    const zgoda = await potwierdz({
      title: `Usunąć „${katalog.nazwa}”?`,
      message: "Pliki zostaną – wrócą do widoku „Wszystkie”. Katalog jest tylko etykietą.",
      confirmLabel: "Usuń katalog",
    });
    if (!zgoda) return;
    try {
      await plikiApi.usunKatalog(katalog.id);
      if (wybrany === katalog.id) setWybrany(WSZYSTKIE);
      odswiez();
      powiadom("Katalog usunięty, pliki zostały.");
    } catch (awaria) {
      setBlad(describe(awaria));
    }
  };

  const zmienNazwePliku = async (plik: PlikPrzestrzeni) => {
    const nazwa = await zapytaj({ tytul: "Zmień nazwę pliku", etykieta: "Nazwa pliku", wartosc: nazwaPliku(plik), potwierdz: "Zmień" });
    if (!nazwa || nazwa === nazwaPliku(plik)) return;
    try {
      await plikiApi.zmienTytul(plik.id, nazwa);
      wczytajPliki();
      powiadom("Nazwa zmieniona.");
    } catch (awaria) {
      setBlad(describe(awaria));
    }
  };

  const przenies = async (ids: string[], katalogId: string | null) => {
    if (!ids.length) return;
    try {
      const wynik = await plikiApi.przypisz(ids, katalogId);
      setZaznaczone(new Set());
      odswiez();
      powiadom(`Przeniesiono: ${liczbaPlikow(wynik.przeniesione)}.`);
    } catch (awaria) {
      setBlad(describe(awaria));
    }
  };

  const usun = async (doUsuniecia: PlikPrzestrzeni[]) => {
    if (!doUsuniecia.length) return;
    const zgoda = await potwierdz({
      title: doUsuniecia.length === 1 ? `Usunąć „${nazwaPliku(doUsuniecia[0])}”?` : `Usunąć ${liczbaPlikow(doUsuniecia.length)}?`,
      message: "Usuniętych plików nie da się odzyskać.",
      confirmLabel: "Usuń",
      danger: true,
    });
    if (!zgoda) return;
    try {
      const wynik = await plikiApi.usunPliki(doUsuniecia.map((plik) => plik.id));
      setZaznaczone(new Set());
      odswiez();
      powiadom(`Usunięto: ${liczbaPlikow(wynik.usuniete)}.`);
    } catch (awaria) {
      setBlad(describe(awaria));
    }
  };

  const pobierzArchiwum = async (ids: string[]) => {
    setZajety(true);
    try {
      const archiwum = await pobierzZip(ids);
      const adres = URL.createObjectURL(archiwum);
      const odnosnik = document.createElement("a");
      odnosnik.href = adres;
      odnosnik.download = "Pliki Nexus.zip";
      document.body.append(odnosnik);
      odnosnik.click();
      odnosnik.remove();
      window.setTimeout(() => URL.revokeObjectURL(adres), 10_000);
    } catch (awaria) {
      setBlad(describe(awaria));
    } finally {
      setZajety(false);
    }
  };

  const doRozmowy = (doWyslania: PlikPrzestrzeni[]) => {
    const zdarzenie = new CustomEvent(ZDARZENIE_DO_ROZMOWY, {
      cancelable: true,
      detail: { pliki: doWyslania.map((plik) => ({ id: plik.id, nazwa: nazwaPliku(plik), mime: plik.mime })) },
    });
    // Powłoka przejmuje zdarzenie (preventDefault), gdy ma panel rozmowy do dołączenia plików.
    if (window.dispatchEvent(zdarzenie)) {
      setBlad("Dołączanie plików do rozmowy nie jest jeszcze dostępne w tym oknie. Pobierz plik i dodaj go w polu wiadomości.");
    }
  };

  const dodajPliki = async (lista: FileList | File[] | null) => {
    const wybrane = lista ? Array.from(lista) : [];
    if (!wybrane.length) return;
    setZajety(true);
    let wyslane = 0;
    try {
      const katalog = wybrany === WSZYSTKIE || wybrany === NIEUPORZADKOWANE ? null : wybrany;
      for (const plik of wybrane) {
        await wgrajPlik(plik, katalog);
        wyslane += 1;
      }
    } catch (awaria) {
      setBlad(describe(awaria));
    } finally {
      setZajety(false);
      if (wyslane) {
        odswiez();
        powiadom(`Dodano: ${liczbaPlikow(wyslane)}.`);
      }
    }
  };

  const nadmiar = (zdarzenie: DragEvent) => zdarzenie.dataTransfer.types.includes("Files");

  const zamknijPodglad = () => {
    setPodglad(null);
    if (idZAdresu()) {
      try {
        window.history.replaceState(window.history.state, "", window.location.pathname);
      } catch {
        /* adres zostaje z parametrem – bez skutku poza powtórnym otwarciem po odświeżeniu */
      }
    }
    setWyrozniony(null);
    wczytajPliki();
  };

  const posortowane = useMemo(() => sortuj(pliki ?? [], sortowanie), [pliki, sortowanie]);
  const wybraneObiekty = useMemo(() => posortowane.filter((plik) => zaznaczone.has(plik.id)), [posortowane, zaznaczone]);

  const nazwaWidoku = useMemo(() => {
    if (wybrany === WSZYSTKIE) return "Wszystkie pliki";
    if (wybrany === NIEUPORZADKOWANE) return "Nieuporządkowane";
    return katalogi?.find((pozycja) => pozycja.id === wybrany)?.nazwa ?? "Katalog";
  }, [wybrany, katalogi]);

  const przeniesDo = (katalogi ?? []).map((katalog) => ({ value: katalog.id, label: katalog.nazwa }));

  const menuPliku = (plik: PlikPrzestrzeni): MenuEntry[] => [
    { id: "otworz", label: "Otwórz", onSelect: () => setPodglad(plik) },
    { id: "nazwa", label: "Zmień nazwę", shortcut: ["F2"], onSelect: () => void zmienNazwePliku(plik) },
    { id: "pobierz", label: "Pobierz", onSelect: () => window.location.assign(pobierzUrl(plik.id)) },
    { id: "rozmowa", label: "Wyślij do rozmowy", onSelect: () => doRozmowy([plik]) },
    { type: "separator" },
    {
      type: "group",
      label: "Przenieś do",
      items: [
        { id: "bez", label: "Wyjmij z katalogu", disabled: plik.katalog_id === null, onSelect: () => void przenies([plik.id], null) },
        ...(katalogi ?? []).map((katalog) => ({
          id: `k-${katalog.id}`,
          label: katalog.nazwa,
          checked: plik.katalog_id === katalog.id,
          onSelect: () => void przenies([plik.id], katalog.id),
        })),
      ],
    },
    { type: "separator" },
    { id: "usun", label: "Usuń", shortcut: ["Delete"], destructive: true, onSelect: () => void usun([plik]) },
  ];

  if (!katalogi) {
    // Bez katalogów nie ma czego narysować; przy błędzie (brak sieci) ekran nie może wisieć
    // na „Wczytywanie…” w nieskończoność.
    return blad ? (
      <div className="flex h-full items-center justify-center">
        <EmptyState icon={<FolderIcon size={26} />} title="Nie udało się wczytać plików">
          <p>{blad}</p>
          <Button
            variant="secondary"
            className="mt-4"
            onClick={() => {
              setBlad("");
              odswiez();
            }}
          >
            Spróbuj ponownie
          </Button>
        </EmptyState>
      </div>
    ) : (
      <Loading />
    );
  }

  const panelKatalogow = {
    katalogi,
    wybrany,
    przestrzen,
    naWybor: (id: string) => {
      setWybrany(id);
      setZaznaczone(new Set());
    },
    naNowy: (rodzajKatalogu: "katalog" | "projekt") => void nowyKatalog(rodzajKatalogu),
    naZmianeNazwy: (katalog: Katalog) => void zmienNazweKatalogu(katalog),
    naUsuniecie: (katalog: Katalog) => void usunKatalog(katalog),
  };
  const wszystkoZaznaczone = posortowane.length > 0 && wybraneObiekty.length === posortowane.length;

  return (
    <>
      <div className="@container flex h-full min-h-0 bg-app pointer-coarse:[&_button:not([role=checkbox])]:min-h-11 pointer-coarse:[&_button:not([role=checkbox])]:min-w-11 pointer-coarse:[&_input:not([type=file])]:min-h-11">
        <KatalogiBoczne {...panelKatalogow} />

        <section
          className={`relative flex min-w-0 flex-1 flex-col ${nadOknem ? "outline-2 -outline-offset-2 outline-accent" : ""}`}
          aria-label="Zawartość"
          onDragOver={(zdarzenie) => {
            if (!nadmiar(zdarzenie)) return;
            zdarzenie.preventDefault();
            setNadOknem(true);
          }}
          onDragLeave={(zdarzenie) => {
            if (!zdarzenie.currentTarget.contains(zdarzenie.relatedTarget as Node | null)) setNadOknem(false);
          }}
          onDrop={(zdarzenie) => {
            if (!nadmiar(zdarzenie)) return;
            zdarzenie.preventDefault();
            setNadOknem(false);
            void dodajPliki(zdarzenie.dataTransfer.files);
          }}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            <KatalogiPrzelacznik {...panelKatalogow} />
            <header className="border-b border-line px-4 py-3 @xl:px-5 @xl:py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h2 className="min-w-0 font-heading text-lg font-semibold break-words" title={nazwaWidoku}>
                  {nazwaWidoku}
                </h2>
                <span className="text-sm text-muted">{pliki?.length ?? 0}</span>
                <div className="ml-auto">
                  <input
                    ref={wysylka}
                    type="file"
                    multiple
                    className="hidden"
                    aria-label="Dodaj pliki"
                    tabIndex={-1}
                    onChange={(zdarzenie) => {
                      void dodajPliki(zdarzenie.target.files);
                      zdarzenie.target.value = "";
                    }}
                  />
                  <Button
                    variant="primary"
                    iconStart={<PlusIcon size={16} />}
                    loading={zajety}
                    loadingLabel="Wysyłanie"
                    onClick={() => wysylka.current?.click()}
                  >
                    Dodaj pliki
                  </Button>
                </div>
              </div>
              <div className="mt-3">
                <Input
                  label="Szukaj w plikach"
                  hideLabel
                  type="search"
                  iconStart={<SearchIcon />}
                  placeholder="Szukaj po nazwie…"
                  value={szukane}
                  onChange={setSzukane}
                  clearable
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Rodzaj plików">
                  {RODZAJE.map((pozycja) => (
                    <Button
                      key={pozycja.id || "wszystko"}
                      size="sm"
                      variant={rodzaj === pozycja.id ? "primary" : "secondary"}
                      aria-pressed={rodzaj === pozycja.id}
                      onClick={() => setRodzaj(pozycja.id)}
                    >
                      {pozycja.etykieta}
                    </Button>
                  ))}
                </div>
                <div className="ml-auto flex items-end gap-1.5">
                  <Select<KluczSortowania>
                    label="Sortuj według"
                    hideLabel
                    size="sm"
                    className="w-32"
                    value={sortowanie.klucz}
                    options={KLUCZE_SORTOWANIA.map((klucz) => ({ value: klucz.id, label: klucz.etykieta }))}
                    onChange={(klucz) => zmienSortowanie({ ...sortowanie, klucz })}
                  />
                  <IconButton
                    icon={sortowanie.malejaco ? <ArrowDownIcon /> : <ArrowUpIcon />}
                    label={sortowanie.malejaco ? "Kolejność malejąca" : "Kolejność rosnąca"}
                    size="sm"
                    onClick={() => zmienSortowanie({ ...sortowanie, malejaco: !sortowanie.malejaco })}
                  />
                  <IconButton
                    icon={<IkonaListy />}
                    label="Widok listy"
                    size="sm"
                    pressed={widok === "lista"}
                    onClick={() => zmienWidok("lista")}
                  />
                  <IconButton
                    icon={<IkonaSiatki />}
                    label="Widok siatki"
                    size="sm"
                    pressed={widok === "siatka"}
                    onClick={() => zmienWidok("siatka")}
                  />
                </div>
              </div>
            </header>
            {posortowane.length > 0 && (
              <div className="sticky top-0 z-10 border-b border-line bg-app px-4 py-2 @xl:px-5">
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-raised px-3 py-2">
                  <Checkbox
                    checked={wszystkoZaznaczone ? true : wybraneObiekty.length > 0 ? "mixed" : false}
                    label={wybraneObiekty.length > 0 ? `Zaznaczono ${wybraneObiekty.length}` : "Zaznacz wszystko"}
                    onChange={(zaznacz) => setZaznaczone(zaznacz ? new Set(posortowane.map((plik) => plik.id)) : new Set())}
                  />
                  {wybraneObiekty.length > 0 && (
                    <>
                      <Button
                        size="sm"
                        loading={zajety}
                        loadingLabel="Pakowanie"
                        onClick={() => void pobierzArchiwum(wybraneObiekty.map((plik) => plik.id))}
                      >
                        Pobierz ZIP
                      </Button>
                      <Select<string>
                        label="Przenieś do katalogu"
                        hideLabel
                        size="sm"
                        className="w-44"
                        placeholder="Przenieś do…"
                        value={null}
                        options={[{ value: BEZ_KATALOGU, label: "Wyjmij z katalogu" }, ...przeniesDo]}
                        onChange={(cel) =>
                          void przenies(
                            wybraneObiekty.map((plik) => plik.id),
                            cel === BEZ_KATALOGU ? null : cel,
                          )
                        }
                      />
                      <Button size="sm" onClick={() => doRozmowy(wybraneObiekty)}>
                        Wyślij do rozmowy
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => void usun(wybraneObiekty)}>
                        Usuń
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setZaznaczone(new Set())}>
                        Odznacz
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}

            {blad && (
              <div className="px-4 pt-4 @xl:px-5">
                <ErrorBanner message={blad} onClose={() => setBlad("")} />
              </div>
            )}

            <div className="p-4 @xl:p-5">
              {bladListy ? (
                <EmptyState icon={<FolderIcon size={26} />} title="Nie udało się wczytać plików">
                  <p>Twoje pliki są bezpieczne. Sprawdź połączenie i spróbuj ponownie.</p>
                  <Button variant="secondary" className="mt-4" onClick={wczytajPliki}>
                    Spróbuj ponownie
                  </Button>
                </EmptyState>
              ) : pliki === null ? (
                <Loading />
              ) : pliki.length === 0 ? (
                <EmptyState icon={<FolderIcon size={26} />} title="Tu jeszcze nic nie ma">
                  <p>
                    {szukane
                      ? `Nic nie pasuje do „${szukane}”.`
                      : "Dodaj pliki albo poproś Nexusa o wykonanie zadania – wyniki trafią tutaj."}
                  </p>
                </EmptyState>
              ) : (
                <WidokPlikow
                  pliki={posortowane}
                  widok={widok}
                  zaznaczone={zaznaczone}
                  wersje={wersje}
                  wyrozniony={wyrozniony}
                  menu={menuPliku}
                  naZaznaczenie={setZaznaczone}
                  naOtworz={setPodglad}
                  naZmianeNazwy={(plik) => void zmienNazwePliku(plik)}
                  naUsuniecie={(doUsuniecia) => void usun(doUsuniecia)}
                />
              )}
            </div>
          </div>
        </section>
      </div>
      {podglad && (
        <PodgladOkno
          plik={podglad}
          wersja={wersje[podglad.id]}
          naZamknij={zamknijPodglad}
          naZapisObrazu={(id, sha256) => setWersje((poprzednie) => ({ ...poprzednie, [id]: sha256 }))}
          naNowyPlik={(nazwa) => {
            odswiez();
            powiadom(`Poprawiony obraz zapisano jako nowy plik: ${nazwa}.`);
          }}
        />
      )}
      {oknoPotwierdzenia}
      {oknoPytania}
      {powiadomienie}
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
