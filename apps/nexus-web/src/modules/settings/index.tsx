// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/settings/index.tsx
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ustawienia: jedno miejsce, w którym użytkownik dostosowuje Nexusa do siebie.
//
// Poprzednia wersja miała trzy kafelki motywu, natywną listę głosów i cztery odsyłacze —
// i na tym kończyły się „ustawienia konta”. Tutaj są rzeczy, które naprawdę należą do
// konta i działają: konto Nexus Home, sposób pracy (czym wysyła się wiadomość, od czego
// zaczyna się dzień, ograniczony ruch), głos, powiadomienia tej przeglądarki, zalogowane
// urządzenia i eksport danych. Każde ustawienie jest podpięte pod działające API —
// przełącznik, który niczego nie zmienia, jest gorszy niż jego brak.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, apiRequest, speakText, type VoiceConfig } from "../../api";
import { oznaczNowosciPrzeczytane } from "../../nowosci";
import { deviceLabel, disablePush, enablePush, pushStatus, type PushStatus } from "../../shell/push";
import { SettingsIcon } from "../../shell/icons";
import { ustawMotyw, type ThemeChoice } from "../../theme";
import { adresPaneluKonta } from "../../account-home";
import { buttonClass } from "../_office/ui";
import { ModuleHeader } from "../_creative/ui";
import { MODULES } from "../registry";
import type { ModulePageProps, NexusModule } from "../registry";
import { preferencje, przySmianiePreferencji, wczytajPreferencje, zapiszPreferencje, type Preferencje } from "../../preferences";
import { PrzelacznikSilnika } from "../../components/preview/switch-engine";
import { useSilnikKodu } from "../../components/preview/engine-code";
import { Button, Select, Switch } from "../../ui";
import { OknoZgodyWizerunku, useZgodaWizerunku } from "../likeness/consent-likeness";

/** Klucz głosu — ten sam, którego używa okno rozmowy głosowej. */
const KLUCZ_GLOSU = "nexus-voice";

/** Profil z `GET /api/account` — dane konta Nexus Home. */
interface Profil {
  nazwa: string;
  email: string;
  plan: string;
  /** Czy plan obejmuje asystenta Nexus (usługa `agent` w Nexus Home) i gdzie wybiera się plan. */
  asystent: boolean;
  plany: string;
  wlasne_konto: boolean;
}

interface Sesja {
  biezaca: boolean;
  utworzona: string;
  ostatnio: string;
  wygasa: string;
  adres_ip: string;
  przegladarka: string;
}

const MOTYWY: Array<{ wartosc: ThemeChoice; nazwa: string; opis: string }> = [
  { wartosc: "system", nazwa: "Jak w systemie", opis: "Nexus idzie za ustawieniem urządzenia." },
  { wartosc: "dark", nazwa: "Ciemny", opis: "Domyślny wygląd Nexusa." },
  { wartosc: "light", nazwa: "Jasny", opis: "Do pracy przy mocnym świetle." },
];

const NAZWY_PLANOW: Record<string, string> = {
  free: "Nexus Free",
  standard: "Personal Standard",
  premium: "Personal Premium",
  professional: "Professional",
  ultra: "Ultra AI",
  administrator: "Administrator instalacji",
};

function czas(iso: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" });
}

function Sekcja({
  tytul,
  opis,
  children,
}: {
  tytul: string;
  opis: string;
  children: React.ReactNode;
}) {
  return (
    // `min-w-0`: bez tego kafel jako element siatki bierze szerokość najdłuższej treści
    // (długi adres e-mail konta to jeden nierozdzielny wyraz) i na telefonie wychodzi
    // poza ekran — pomiar pokazał kafel 506 px w kolumnie szerokiej na 358 px.
    <section className="min-w-0 rounded-2xl border border-line bg-raised p-5">
      <h2 className="font-heading text-base font-semibold text-fg">{tytul}</h2>
      <p className="mt-1 text-sm text-muted">{opis}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Wiersz ustawienia: nazwa i wyjaśnienie po lewej, sterowanie po prawej.
 */
function Wiersz({
  tytul,
  opis,
  children,
}: {
  tytul: string;
  opis: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 py-3 first:pt-0 last:border-b-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-fg">{tytul}</p>
        <p className="mt-0.5 text-xs text-muted">{opis}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Konto({ profil }: { profil: Profil | null }) {
  const [stan, setStan] = useState("");

  if (!profil) {
    return (
      <Sekcja tytul="Konto" opis="Kto jest zalogowany.">
        <p className="text-sm text-muted">Wczytywanie…</p>
      </Sekcja>
    );
  }

  /** Wylogowanie z okna konta: sesja kończy się w Nexusie i w Nexus Home. */
  const wyloguj = async () => {
    setStan("Wylogowywanie…");
    let adres = "";
    try {
      adres = (await api.logout()).wyloguj;
    } catch {
      // Brak odpowiedzi serwera nie zatrzymuje wyjścia: ciasteczko sesji i tak wygasa.
    }
    window.location.assign(adres || "/zaloguj");
  };

  return (
    <Sekcja tytul="Konto" opis="Konto Danaco Nexus Home, którym pracujesz w Nexusie.">
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        {/* `min-w-0` na wierszu: adres e-mail to jeden nierozdzielny wyraz i bez tego rozpycha siatkę. */}
        <div className="flex min-w-0 items-center gap-2">
          <dt className="shrink-0 whitespace-nowrap text-muted">Nazwa:</dt>
          <dd className="min-w-0 truncate text-fg">{profil.nazwa || "–"}</dd>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <dt className="shrink-0 whitespace-nowrap text-muted">Adres e-mail:</dt>
          <dd className="min-w-0 truncate text-fg" title={profil.email}>
            {profil.email || "–"}
          </dd>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <dt className="shrink-0 whitespace-nowrap text-muted">Plan:</dt>
          <dd className="min-w-0 truncate text-fg">{NAZWY_PLANOW[profil.plan] ?? (profil.plan || "–")}</dd>
        </div>
      </dl>
      {!profil.asystent && (
        <p className="mt-3 rounded-lg bg-hover px-3 py-2 text-sm text-muted">
          Twój plan nie obejmuje asystenta Nexus. Rozmowy i zlecenia ruszą po wyborze planu z asystentem.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line/60 pt-4">
        {!profil.asystent && (
          <a href={profil.plany} target="_blank" rel="noopener" className={`${buttonClass.primary} ui-nacisk`}>
            Wybierz plan
          </a>
        )}
        {profil.wlasne_konto && (
          <a
            href={adresPaneluKonta()}
            className={`${profil.asystent ? buttonClass.primary : buttonClass.secondary} ui-nacisk`}
          >
            Zarządzaj kontem
          </a>
        )}
        <Button variant="secondary" onClick={() => void wyloguj()}>
          Wyloguj
        </Button>
        <span role="status" className="text-sm text-muted">{stan}</span>
      </div>
      {profil.wlasne_konto && (
        <p className="mt-3 text-xs text-muted">Nazwę, hasło, plan i płatności zmienisz w panelu konta Nexus Home.</p>
      )}
    </Sekcja>
  );
}

function Wyglad({ dane, ustaw }: { dane: Preferencje; ustaw: (zmiany: Partial<Preferencje>) => void }) {
  return (
    <Sekcja tytul="Wygląd i ruch" opis="Motyw okna i to, ile się w nim dzieje.">
      <div role="radiogroup" aria-label="Motyw" className="grid gap-2 sm:grid-cols-3">
        {MOTYWY.map((pozycja) => (
          <button
            key={pozycja.wartosc}
            type="button"
            role="radio"
            aria-checked={dane.motyw === pozycja.wartosc}
            onClick={() => void ustawMotyw(pozycja.wartosc)}
            className={`ui-nacisk rounded-xl border px-4 py-3 text-left transition-colors ${
              dane.motyw === pozycja.wartosc
                ? "border-accent bg-accent-soft text-accent"
                : "border-line-control hover:bg-hover"
            }`}
          >
            <span className="block text-sm font-medium">{pozycja.nazwa}</span>
            <span className="mt-0.5 block text-xs text-muted">{pozycja.opis}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 border-t border-line/60 pt-4">
        <Switch
          label="Ograniczony ruch"
          description="Wyłącza animacje i nagrania w interfejsie. Niezależnie od tego Nexus szanuje ustawienie systemu."
          checked={dane.ograniczony_ruch}
          onChange={(wlaczone) => ustaw({ ograniczony_ruch: wlaczone })}
        />
      </div>
    </Sekcja>
  );
}

/** Silnik edytora kodu: ten sam wybór co przełącznik w oknie pliku (klucz `nexus-silnik-kodu`). */
function EdytorKodu() {
  const [silnik, ustawSilnik] = useSilnikKodu();
  return (
    <Sekcja tytul="Edytor kodu" opis="Czym otwierają się pliki tekstowe i kod w podglądzie oraz w edycji.">
      <Wiersz
        tytul="Silnik edytora"
        opis="Rozbudowany jest jak w edytorach na komputerze, lekki jest szybszy i oszczędniejszy. Zmiana działa od razu w otwartych plikach."
      >
        <PrzelacznikSilnika silnik={silnik} naZmiane={ustawSilnik} className="w-56" />
      </Wiersz>
    </Sekcja>
  );
}

function Praca({
  dane,
  ustaw,
}: {
  dane: Preferencje;
  ustaw: (zmiany: Partial<Preferencje>) => void;
}) {
  const moduly = useMemo(
    () => [
      { value: "chat", label: "Czat" },
      ...MODULES.map((modul) => ({ value: modul.id, label: modul.label })),
    ],
    [],
  );
  return (
    <Sekcja tytul="Praca" opis="Jak zaczyna się dzień i czym wysyłasz wiadomość.">
      <Wiersz tytul="Wysyłanie wiadomości" opis="Na telefonie Enter zawsze dodaje nową linię – wysyła przycisk.">
        <Select
          label="Wysyłanie wiadomości"
          hideLabel
          size="sm"
          className="w-56"
          value={dane.wysylka}
          onChange={(wybor) => ustaw({ wysylka: wybor as Preferencje["wysylka"] })}
          options={[
            { value: "enter", label: "Enter wysyła", description: "Shift + Enter robi nową linię." },
            { value: "ctrl-enter", label: "Ctrl + Enter wysyła", description: "Enter robi nową linię." },
          ]}
        />
      </Wiersz>
      <Wiersz tytul="Moduł na start" opis="To okno otwiera się zaraz po zalogowaniu.">
        <Select
          label="Moduł na start"
          hideLabel
          size="sm"
          className="w-56"
          value={dane.modul_startowy}
          onChange={(wybor) => ustaw({ modul_startowy: wybor })}
          options={moduly}
        />
      </Wiersz>
    </Sekcja>
  );
}

function Glos({ dane, ustaw }: { dane: Preferencje; ustaw: (zmiany: Partial<Preferencje>) => void }) {
  const [konfiguracja, setKonfiguracja] = useState<VoiceConfig | null>(null);
  const [odtwarza, setOdtwarza] = useState(false);
  const dzwiek = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    api.voiceConfig().then(setKonfiguracja).catch(() => setKonfiguracja(null));
  }, []);

  const wybrany = dane.glos || konfiguracja?.voices[0]?.id || "";

  const posluchaj = async () => {
    if (!wybrany) return;
    setOdtwarza(true);
    try {
      const mowa = await speakText("Tu Danaco Nexus. Tak brzmi wybrany głos.", wybrany);
      dzwiek.current?.pause();
      const element = new Audio(URL.createObjectURL(mowa));
      dzwiek.current = element;
      element.onended = () => setOdtwarza(false);
      await element.play();
    } catch {
      setOdtwarza(false);
    }
  };

  if (!konfiguracja?.available) {
    return (
      <Sekcja tytul="Rozmowa głosowa" opis="Mówisz do Nexusa, a on odpowiada na głos.">
        <p className="text-sm text-muted">Rozmowa głosowa nie jest w tej chwili dostępna.</p>
      </Sekcja>
    );
  }

  return (
    <Sekcja tytul="Rozmowa głosowa" opis="Głos, którym Nexus czyta odpowiedzi.">
      <Wiersz tytul="Głos" opis="Ten sam głos słyszysz w oknie rozmowy głosowej.">
        <div className="flex items-center gap-2">
          <Select
            label="Głos"
            hideLabel
            size="sm"
            className="w-56"
            value={wybrany}
            onChange={(wybor) => {
              ustaw({ glos: wybor });
              try {
                localStorage.setItem(KLUCZ_GLOSU, wybor);
              } catch {
                // Zablokowane dane witryny — wybór zostaje na koncie.
              }
            }}
            options={konfiguracja.voices.map((pozycja) => ({ value: pozycja.id, label: pozycja.name }))}
          />
          <Button variant="secondary" size="sm" onClick={() => void posluchaj()} disabled={odtwarza}>
            {odtwarza ? "Gra…" : "Posłuchaj"}
          </Button>
        </div>
      </Wiersz>
    </Sekcja>
  );
}

function Powiadomienia() {
  const [stan, setStan] = useState<PushStatus | null>(null);
  const [pracuje, setPracuje] = useState(false);

  useEffect(() => {
    pushStatus().then(setStan).catch(() => setStan("unsupported"));
  }, []);

  const przelacz = async (wlaczone: boolean) => {
    setPracuje(true);
    try {
      setStan(wlaczone ? await enablePush() : await disablePush());
    } finally {
      setPracuje(false);
    }
  };

  const opis: Record<PushStatus, string> = {
    unsupported: "Ta przeglądarka nie obsługuje powiadomień.",
    "server-off": "Powiadomienia nie są włączone na tym serwerze.",
    denied: "Powiadomienia są zablokowane w ustawieniach przeglądarki – odblokuj je tam.",
    off: "Wyłączone na tym urządzeniu.",
    on: "Włączone na tym urządzeniu.",
  };

  return (
    <Sekcja
      tytul="Powiadomienia"
      opis="Nexus daje znać, gdy zadanie się zakończy albo nie powiedzie. Nie powiadamia, gdy rozmowa z tym zadaniem jest otwarta w aktywnym oknie."
    >
      <Switch
        label="Powiadomienia w tej przeglądarce"
        description={stan ? opis[stan] : "Sprawdzam…"}
        checked={stan === "on"}
        disabled={pracuje || stan === null || stan === "unsupported" || stan === "server-off" || stan === "denied"}
        onChange={(wlaczone) => void przelacz(wlaczone)}
      />
    </Sekcja>
  );
}

/** Zgoda na przetwarzanie wizerunku (art. 9 ust. 2 lit. a RODO): stan, udzielenie i wycofanie. */
function Wizerunek() {
  const { stan, blad, zajety, wycofaj, wczytaj } = useZgodaWizerunku();
  const [okno, setOkno] = useState(false);
  const [potwierdzenie, setPotwierdzenie] = useState(false);
  const [wynik, setWynik] = useState("");

  const wycofajZgode = async () => {
    const odpowiedz = await wycofaj();
    setPotwierdzenie(false);
    if (odpowiedz) setWynik(`Zgoda wycofana. Usunięte pliki z danymi twarzy: ${odpowiedz.usuniete_pliki ?? 0}.`);
  };

  return (
    <Sekcja
      tytul="Wizerunek i programy do twarzy"
      opis="Poprawa, wycinanie, podmiana i animacja twarzy wymagają Twojej wyraźnej zgody (art. 9 ust. 2 lit. a RODO)."
    >
      <Wiersz
        tytul={stan?.udzielona ? "Zgoda udzielona" : "Brak zgody"}
        opis={
          stan?.udzielona
            ? `Od ${czas(stan.udzielona_at ?? "")}. Wycofanie blokuje programy do twarzy i usuwa z konta pliki z ich wynikami (w tym wycięte twarze i wzorce).`
            : stan?.wycofana_at
              ? `Wycofana ${czas(stan.wycofana_at)}. Programy do twarzy są zablokowane.`
              : "Programy do twarzy są zablokowane, dopóki nie wyrazisz zgody."
        }
      >
        {stan?.udzielona ? (
          potwierdzenie ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="destructive" onClick={() => void wycofajZgode()} disabled={zajety}>
                Wycofaj i usuń dane
              </Button>
              <Button variant="secondary" onClick={() => setPotwierdzenie(false)}>
                Anuluj
              </Button>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setPotwierdzenie(true)}>
              Wycofaj zgodę
            </Button>
          )
        ) : (
          <Button variant="secondary" onClick={() => setOkno(true)} disabled={!stan}>
            Wyraź zgodę
          </Button>
        )}
      </Wiersz>
      <p role="status" className="mt-3 text-sm text-muted">
        {blad || wynik}
      </p>
      {okno && (
        <OknoZgodyWizerunku
          onClose={() => {
            setOkno(false);
            wczytaj();
          }}
        />
      )}
    </Sekcja>
  );
}

function Bezpieczenstwo() {
  const [sesje, setSesje] = useState<Sesja[] | null>(null);
  const [stan, setStan] = useState("");

  const wczytaj = useCallback(() => {
    apiRequest<Sesja[]>("GET", "/api/account/sessions")
      .then(setSesje)
      .catch(() => setSesje([]));
  }, []);

  useEffect(wczytaj, [wczytaj]);

  const zakoncz = async () => {
    setStan("Wylogowywanie…");
    try {
      const wynik = await apiRequest<{ zakonczone: number }>("POST", "/api/account/sessions/end-others");
      setStan(
        wynik.zakonczone === 0
          ? "Nie było innych zalogowanych przeglądarek."
          : `Wylogowano ${wynik.zakonczone}.`,
      );
      wczytaj();
    } catch (powod) {
      setStan(powod instanceof Error ? powod.message : "Nie udało się wylogować pozostałych.");
    }
  };

  const pobierz = async () => {
    const dane = await apiRequest<unknown>("GET", "/api/account/export");
    const plik = new Blob([JSON.stringify(dane, null, 2)], { type: "application/json" });
    const adres = URL.createObjectURL(plik);
    const odsylacz = document.createElement("a");
    odsylacz.href = adres;
    odsylacz.download = "danaco-nexus-moje-dane.json";
    odsylacz.click();
    URL.revokeObjectURL(adres);
  };

  return (
    <Sekcja tytul="Bezpieczeństwo i dane" opis="Gdzie jesteś zalogowany i co Nexus o Tobie trzyma.">
      <ul className="divide-y divide-line/60">
        {sesje === null && <li className="py-3 text-sm text-muted">Wczytywanie…</li>}
        {sesje?.length === 0 && <li className="py-3 text-sm text-muted">Brak zapisanych sesji.</li>}
        {sesje?.map((sesja) => (
          <li key={`${sesja.utworzona}-${sesja.adres_ip}`} className="flex flex-wrap items-center gap-2 py-3">
            <span className="min-w-0 flex-1 text-sm text-fg">
              {sesja.przegladarka ? deviceLabel(sesja.przegladarka) : "Nieznana przeglądarka"}
              {sesja.biezaca && <span className="ml-2 rounded-md bg-accent-soft px-1.5 py-0.5 text-xs text-accent">ta przeglądarka</span>}
            </span>
            <span className="text-xs text-muted">
              {sesja.adres_ip || "–"} · ostatnio {czas(sesja.ostatnio)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => void zakoncz()}>
          Wyloguj pozostałe przeglądarki
        </Button>
        <Button variant="secondary" onClick={() => void pobierz()}>
          Pobierz moje dane (JSON)
        </Button>
        <span role="status" className="text-sm text-muted">{stan}</span>
      </div>
    </Sekcja>
  );
}

interface Nowosc {
  tytul: string;
  tresc: string;
  rodzaj: string;
}

/** Co przyniosło bieżące wydanie.
 *
 * Produkt zmienia się po kilkanaście razy dziennie, a jedyną informacją o nowym wydaniu
 * było to, że coś wygląda inaczej. Wykaz bierze się z dziennika zmian wydania, więc nie
 * trzeba go pisać drugi raz i nie da się go zapomnieć zaktualizować.
 */
export function CoNowego() {
  const [dane, setDane] = useState<{ pozycje: Nowosc[]; wszystkich: number; wydanie: string } | null>(null);
  const [wszystkie, setWszystkie] = useState(false);

  useEffect(() => {
    void apiRequest<{ pozycje: Nowosc[]; wszystkich: number; wydanie: string }>("GET", "/api/news")
      .then(setDane)
      .catch(() => setDane({ pozycje: [], wszystkich: 0, wydanie: "" }));
  }, []);

  // Otwarte Ustawienia z widocznym wykazem gaszą kropkę przy „Więcej” w pasku modułów.
  useEffect(() => {
    if (dane?.wydanie && dane.pozycje.length) oznaczNowosciPrzeczytane(dane.wydanie);
  }, [dane]);

  if (!dane || !dane.pozycje.length) return null;
  const widoczne = wszystkie ? dane.pozycje : dane.pozycje.slice(0, 4);
  return (
    <Sekcja
      tytul="Co nowego"
      opis={dane.wydanie ? `Zmiany z wydania z ${dane.wydanie}.` : "Zmiany z bieżącego wydania."}
    >
      <ul className="grid gap-3">
        {widoczne.map((pozycja) => (
          <li key={pozycja.tytul} className="min-w-0 border-l-2 border-accent/40 pl-3">
            <span className="block text-sm font-medium text-fg">{pozycja.tytul}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted">{pozycja.tresc}</span>
          </li>
        ))}
      </ul>
      {dane.pozycje.length > widoczne.length && (
        <button
          type="button"
          className="mt-3 text-sm text-accent hover:underline"
          onClick={() => setWszystkie(true)}
        >
          Pokaż pozostałe ({dane.pozycje.length - widoczne.length})
        </button>
      )}
    </Sekcja>
  );
}

/** Nazwa modułu z rejestru; przy braku modułu w tej wersji – sam identyfikator. */
function nazwaModulu(id: string): string {
  return MODULES.find((modul) => modul.id === id)?.label ?? id;
}

/** Odsyła tam, gdzie ustawienie musi zajść w swoim kontekście. */
function Skroty({ openModule }: { openModule: (id: string) => void }) {
  // Nazwa pozycji to nazwa modułu z rejestru (etykieta = nagłówek = pozycja w Ustawieniach).
  const pozycje: Array<{ id: string; tytul: string; opis: string }> = [
    { id: "poczta", tytul: nazwaModulu("poczta"), opis: "Podłącz własną pocztę, ustaw podpis i konto do wysyłki." },
    { id: "urzadzenia", tytul: nazwaModulu("urzadzenia"), opis: "Klucze dla telefonu, komputera i rozszerzenia przeglądarki." },
    { id: "platnosci", tytul: nazwaModulu("platnosci"), opis: "Wykorzystanie, przedłużenie dostępu, faktury." },
    { id: "cloud", tytul: nazwaModulu("cloud"), opis: "Pliki, wersje i synchronizacja z komputerem." },
  ];
  return (
    <Sekcja tytul="Pozostałe ustawienia" opis="Rzeczy, które ustawia się tam, gdzie z nich korzystasz.">
      <ul className="grid gap-2 sm:grid-cols-2">
        {pozycje.map((pozycja) => (
          <li key={pozycja.id}>
            <button
              type="button"
              onClick={() => openModule(pozycja.id)}
              className="ui-nacisk w-full rounded-xl border border-line-control px-4 py-3 text-left transition-colors hover:bg-hover"
            >
              <span className="block text-sm font-medium text-fg">{pozycja.tytul}</span>
              <span className="mt-0.5 block text-xs text-muted">{pozycja.opis}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sekcja>
  );
}

function UstawieniaPage({ openModule }: ModulePageProps) {
  const [dane, setDane] = useState<Preferencje>(preferencje);
  const [profil, setProfil] = useState<Profil | null>(null);

  // Zmiana motywu (i każda inna zapisana gdzie indziej w oknie) od razu odświeża zaznaczenia.
  useEffect(() => przySmianiePreferencji(setDane), []);

  useEffect(() => {
    wczytajPreferencje().then(setDane).catch(() => undefined);
    apiRequest<Profil>("GET", "/api/account").then(setProfil).catch(() => setProfil(null));
  }, []);

  const ustaw = useCallback((zmiany: Partial<Preferencje>) => {
    setDane((biezace) => ({ ...biezace, ...zmiany }));
    void zapiszPreferencje(zmiany).then(setDane).catch(() => undefined);
  }, []);

  return (
    <div className="h-full overflow-y-auto">
      <ModuleHeader title="Ustawienia" subtitle="Konto, wygląd, praca, głos, powiadomienia i Twoje dane." />
      <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
        <div className="grid gap-4">
          <Konto profil={profil} />
          <Wyglad dane={dane} ustaw={ustaw} />
          <Praca dane={dane} ustaw={ustaw} />
          <EdytorKodu />
          <Glos dane={dane} ustaw={ustaw} />
          <Powiadomienia />
          <Wizerunek />
          <Bezpieczenstwo />
          <CoNowego />
          <Skroty openModule={openModule} />
        </div>
      </div>
    </div>
  );
}

export const module: NexusModule = {
  id: "ustawienia",
  label: "Ustawienia",
  description: "Konto, wygląd, praca, głos, powiadomienia i dane",
  icon: SettingsIcon,
  order: 800,
  Page: UstawieniaPage,
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
