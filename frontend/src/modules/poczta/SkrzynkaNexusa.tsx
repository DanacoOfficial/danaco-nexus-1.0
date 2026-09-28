// Skrzynka w domenie Nexusa (nexus.mail.pl): założenie, adres z przyciskiem „Kopiuj”, hasła
// aplikacji do programów pocztowych, eksport i usunięcie.
//
// Obca firma ma domenę nexus.pl z działającą pocztą, więc adres skrzynki pokazujemy zawsze
// w całości, z przyciskiem kopiowania i z ostrzeżeniem o końcówce — wiadomości wysłane na
// „…@nexus.pl” trafiłyby do kogoś innego. Bez serwera poczty na instalacji sekcja się nie pokazuje.

import { useEffect, useState, type FormEvent } from "react";
import { describe as opisBledu } from "../_biuro/http";
import { buttonClass, copyText, ErrorBanner, Field, inputClass, Modal } from "../_biuro/ui";
import {
  DOMENA_OBCA,
  nazwaZWpisu,
  rozmiar,
  skrzynkiApi,
  type NoweHasloAplikacji,
  type SerwerPoczty,
  type SkrzynkaNexusa as Skrzynka,
  type SprawdzenieNazwy,
  type StanSkrzynek,
} from "./api";

/** Przycisk kopiujący pełny adres do schowka. */
export function KopiujAdres({ adres }: { adres: string }) {
  const [skopiowano, setSkopiowano] = useState(false);
  useEffect(() => {
    if (!skopiowano) return;
    const zegar = window.setTimeout(() => setSkopiowano(false), 2000);
    return () => window.clearTimeout(zegar);
  }, [skopiowano]);
  return (
    <button
      type="button"
      className={buttonClass.ghost}
      aria-label={`Kopiuj adres ${adres}`}
      onClick={() => void copyText(adres).then(() => setSkopiowano(true))}
    >
      {skopiowano ? "Skopiowano" : "Kopiuj"}
    </button>
  );
}

/** Pełny adres skrzynki (bez skracania) z przyciskiem „Kopiuj”. */
export function AdresSkrzynki({ adres, duzy = false }: { adres: string; duzy?: boolean }) {
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-1">
      <span className={`font-mono break-all text-fg ${duzy ? "text-base font-semibold" : "text-sm"}`}>{adres}</span>
      <KopiujAdres adres={adres} />
    </span>
  );
}

export function OstrzezenieDomeny({ domena }: { domena: string }) {
  return (
    <p className="text-xs text-muted">
      Adres kończy się na <strong className="text-fg">@{domena}</strong> — nie na @{DOMENA_OBCA}. Domena {DOMENA_OBCA}{" "}
      należy do innej firmy: poczta wysłana tam nie trafi do Ciebie. Podając adres, kopiuj go w całości.
    </p>
  );
}

function data(wartosc: string | null): string {
  return wartosc ? new Date(wartosc).toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" }) : "";
}

function OpisStanu({ skrzynka }: { skrzynka: Skrzynka }) {
  if (skrzynka.stan === "czynna") return <span className="text-xs text-success">Działa</span>;
  if (skrzynka.stan === "zakladana") return <span className="text-xs text-muted">Zakładanie trwa…</span>;
  if (skrzynka.stan === "usuwana") return <span className="text-xs text-muted">Usuwanie trwa…</span>;
  return (
    <span className="text-xs text-danger">
      Wstrzymana: plan nie obejmuje skrzynki. Poczta nie jest przyjmowana ani wysyłana; treść możesz przeczytać
      i wyeksportować do {data(skrzynka.usuniecie_at)}, potem zostanie usunięta.
    </span>
  );
}

function UstawieniaProgramu({ haslo, serwer }: { haslo: NoweHasloAplikacji; serwer: SerwerPoczty }) {
  return (
    <div role="status" className="mt-3 space-y-2 rounded-lg border border-success/40 bg-success-soft px-3.5 py-3 text-sm">
      <p className="font-medium text-fg">Hasło aplikacji „{haslo.haslo.etykieta}” — widzisz je tylko teraz:</p>
      <span className="inline-flex max-w-full flex-wrap items-center gap-1">
        <code className="break-all rounded bg-app px-2 py-1 font-mono text-fg">{haslo.tajne}</code>
        <button type="button" className={buttonClass.ghost} onClick={() => void copyText(haslo.tajne)}>
          Kopiuj hasło
        </button>
      </span>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted">
        <dt>Login</dt>
        <dd className="font-mono break-all text-fg">{haslo.login}</dd>
        <dt>Odbiór (IMAP)</dt>
        <dd className="text-fg">
          {serwer.host}, port {serwer.imap_port}, SSL/TLS
        </dd>
        <dt>Wysyłka (SMTP)</dt>
        <dd className="text-fg">
          {serwer.host}, port {serwer.smtp_port}, SSL/TLS
        </dd>
      </dl>
    </div>
  );
}

function PozycjaSkrzynki({
  skrzynka,
  serwer,
  onZmiana,
}: {
  skrzynka: Skrzynka;
  serwer: SerwerPoczty;
  onZmiana: () => void;
}) {
  const [etykieta, setEtykieta] = useState("");
  const [noweHaslo, setNoweHaslo] = useState<NoweHasloAplikacji | null>(null);
  const [blad, setBlad] = useState("");
  const [komunikat, setKomunikat] = useState("");
  const [zajety, setZajety] = useState(false);
  const [usuwanie, setUsuwanie] = useState(false);
  const [potwierdzenie, setPotwierdzenie] = useState("");
  const dostepna = skrzynka.stan === "czynna" || skrzynka.stan === "wstrzymana";

  const wykonaj = async (dzialanie: () => Promise<void>) => {
    setZajety(true);
    setBlad("");
    setKomunikat("");
    try {
      await dzialanie();
    } catch (awaria) {
      setBlad(opisBledu(awaria));
    } finally {
      setZajety(false);
    }
  };

  const utworzHaslo = (zdarzenie: FormEvent) => {
    zdarzenie.preventDefault();
    void wykonaj(async () => {
      setNoweHaslo(await skrzynkiApi.noweHaslo(skrzynka.id, etykieta));
      setEtykieta("");
      onZmiana();
    });
  };

  const usun = () =>
    wykonaj(async () => {
      await skrzynkiApi.usun(skrzynka.id, potwierdzenie);
      setUsuwanie(false);
      onZmiana();
    });

  return (
    <li className="space-y-3 rounded-xl border border-line bg-app px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdresSkrzynki adres={skrzynka.adres} duzy />
        <OpisStanu skrzynka={skrzynka} />
      </div>
      {skrzynka.limit_bajtow > 0 && (
        <p className="text-xs text-muted">
          Poczta zajmuje {rozmiar(skrzynka.uzyte_bajty)} z {rozmiar(skrzynka.limit_bajtow)} przestrzeni konta.
        </p>
      )}

      {dostepna && (
        <div>
          <h4 className="text-sm font-medium text-fg">Programy pocztowe i telefon</h4>
          <p className="mt-0.5 text-xs text-muted">
            Każdy program dostaje własne hasło aplikacji. Zgubiony telefon odwołujesz jednym przyciskiem.
          </p>
          {skrzynka.hasla_aplikacji.length > 0 && (
            <ul className="mt-2 space-y-1">
              {skrzynka.hasla_aplikacji.map((haslo) => (
                <li key={haslo.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate">
                    {haslo.etykieta} <span className="text-xs text-subtle">od {data(haslo.utworzone_at)}</span>
                  </span>
                  <button
                    type="button"
                    className={buttonClass.ghost}
                    disabled={zajety}
                    onClick={() =>
                      void wykonaj(async () => {
                        await skrzynkiApi.odwolajHaslo(skrzynka.id, haslo.id);
                        setNoweHaslo((obecne) => (obecne?.haslo.id === haslo.id ? null : obecne));
                        onZmiana();
                      })
                    }
                  >
                    Odwołaj
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={utworzHaslo} className="mt-2 flex flex-wrap items-end gap-2">
            <div className="min-w-[12rem] flex-1">
              <Field label="Nazwa programu">
                <input
                  className={inputClass}
                  placeholder="np. Thunderbird w domu"
                  maxLength={100}
                  value={etykieta}
                  onChange={(zdarzenie) => setEtykieta(zdarzenie.target.value)}
                />
              </Field>
            </div>
            <button type="submit" disabled={zajety} className={buttonClass.secondary}>
              Utwórz hasło aplikacji
            </button>
          </form>
          {noweHaslo && <UstawieniaProgramu haslo={noweHaslo} serwer={serwer} />}
        </div>
      )}

      {blad && <ErrorBanner message={blad} onClose={() => setBlad("")} />}
      {komunikat && <p className="text-xs text-success">{komunikat}</p>}

      {dostepna && (
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          <button
            type="button"
            className={buttonClass.secondary}
            disabled={zajety || Boolean(skrzynka.eksport_zlecony_at)}
            onClick={() =>
              void wykonaj(async () => {
                await skrzynkiApi.eksport(skrzynka.id);
                setKomunikat("Archiwum poczty pojawi się w module Pliki w ciągu kilku minut.");
                onZmiana();
              })
            }
          >
            {skrzynka.eksport_zlecony_at ? "Eksport w toku…" : "Eksportuj pocztę do Plików"}
          </button>
          <button
            type="button"
            className={buttonClass.secondary}
            disabled={zajety}
            onClick={() => {
              setPotwierdzenie("");
              setUsuwanie(true);
            }}
          >
            Usuń skrzynkę
          </button>
        </div>
      )}

      {usuwanie && (
        <Modal
          title="Usunąć skrzynkę?"
          onClose={() => setUsuwanie(false)}
          footer={
            <>
              <button type="button" className={buttonClass.secondary} onClick={() => setUsuwanie(false)}>
                Anuluj
              </button>
              <button
                type="button"
                className={buttonClass.danger}
                disabled={zajety || potwierdzenie.trim().toLowerCase() !== skrzynka.adres}
                onClick={() => void usun()}
              >
                Usuń skrzynkę i pocztę
              </button>
            </>
          }
        >
          <div className="space-y-3 text-sm">
            <p>
              Skrzynka <strong className="font-mono break-all">{skrzynka.adres}</strong> zniknie razem z całą pocztą —
              od razu i bez możliwości odzyskania. Adres nie wróci już do użytku, także dla Ciebie.
            </p>
            <p className="text-muted">Jeśli chcesz zachować pocztę, najpierw wyeksportuj ją do Plików.</p>
            <Field label="Wpisz pełny adres skrzynki, aby potwierdzić">
              <input
                className={inputClass}
                autoComplete="off"
                value={potwierdzenie}
                onChange={(zdarzenie) => setPotwierdzenie(zdarzenie.target.value)}
              />
            </Field>
            {blad && <ErrorBanner message={blad} />}
          </div>
        </Modal>
      )}
    </li>
  );
}

function Zakladanie({ stan, onZalozona }: { stan: StanSkrzynek; onZalozona: (skrzynka: Skrzynka) => void }) {
  const [wpis, setWpis] = useState(stan.propozycja);
  const [sprawdzenie, setSprawdzenie] = useState<SprawdzenieNazwy | null>(null);
  const [blad, setBlad] = useState("");
  const [zajety, setZajety] = useState(false);
  const nazwa = nazwaZWpisu(wpis, stan.domena);
  const obca = nazwa.includes("@");

  useEffect(() => {
    setSprawdzenie(null);
    if (!nazwa || obca) return;
    const przerwij = new AbortController();
    const zegar = window.setTimeout(() => {
      skrzynkiApi
        .sprawdz(nazwa, przerwij.signal)
        .then(setSprawdzenie)
        .catch(() => undefined);
    }, 300);
    return () => {
      window.clearTimeout(zegar);
      przerwij.abort();
    };
  }, [nazwa, obca]);

  const zaloz = async (zdarzenie: FormEvent) => {
    zdarzenie.preventDefault();
    setZajety(true);
    setBlad("");
    try {
      onZalozona((await skrzynkiApi.zaloz(nazwa)).skrzynka);
    } catch (awaria) {
      setBlad(opisBledu(awaria));
    } finally {
      setZajety(false);
    }
  };

  return (
    <form onSubmit={zaloz} className="mt-4 space-y-3">
      <Field label="Nazwa skrzynki (część przed @)">
        <div className="flex items-center gap-1">
          <input
            className={inputClass}
            autoComplete="off"
            spellCheck={false}
            placeholder="imie.nazwisko"
            maxLength={320}
            value={wpis}
            onChange={(zdarzenie) => setWpis(zdarzenie.target.value)}
          />
          <span className="shrink-0 font-mono text-sm text-muted">@{stan.domena}</span>
        </div>
      </Field>
      {nazwa && !obca && (
        <p className="text-sm">
          Twój adres: <span className="font-mono font-semibold break-all text-fg">{`${nazwa}@${stan.domena}`}</span>
        </p>
      )}
      {obca && (
        <p className="text-sm text-danger">
          Wpisz tylko część przed @ — adres zawsze kończy się na @{stan.domena}
          {nazwa.endsWith(`@${DOMENA_OBCA}`) ? `, nie na @${DOMENA_OBCA} (to domena innej firmy).` : "."}
        </p>
      )}
      {sprawdzenie && !sprawdzenie.wolny && (
        <div className="text-sm text-danger">
          <p>{sprawdzenie.powod}</p>
          {sprawdzenie.propozycje.length > 0 && (
            <p className="mt-1 flex flex-wrap items-center gap-1 text-muted">
              Wolne:
              {sprawdzenie.propozycje.map((propozycja) => (
                <button key={propozycja} type="button" className={buttonClass.ghost} onClick={() => setWpis(propozycja)}>
                  {propozycja}@{stan.domena}
                </button>
              ))}
            </p>
          )}
        </div>
      )}
      <OstrzezenieDomeny domena={stan.domena} />
      {blad && <ErrorBanner message={blad} />}
      <button
        type="submit"
        disabled={zajety || !nazwa || obca || sprawdzenie?.wolny === false}
        className={buttonClass.primary}
      >
        {zajety ? "Zakładam…" : "Załóż skrzynkę"}
      </button>
    </form>
  );
}

/** Sekcja „Skrzynka w Nexusie” w ustawieniach modułu Poczta. */
export function SkrzynkaNexusa({ onZmiana }: { onZmiana: () => void }) {
  const [stan, setStan] = useState<StanSkrzynek | null>(null);
  const [blad, setBlad] = useState("");
  const [powitanie, setPowitanie] = useState<Skrzynka | null>(null);

  const wczytaj = (odswiez = false) =>
    skrzynkiApi
      .stan(odswiez)
      .then((wynik) => {
        setStan(wynik);
        setBlad("");
      })
      .catch((awaria) => setBlad(opisBledu(awaria)));

  useEffect(() => {
    void wczytaj(true);
  }, []);

  if (!stan?.dostepne) return null;

  const zmiana = () => {
    void wczytaj();
    onZmiana();
  };

  return (
    <section aria-labelledby="skrzynka-nexusa" className="mt-6 rounded-xl border border-line bg-raised px-4 py-4">
      <h3 id="skrzynka-nexusa" className="font-heading text-base font-semibold text-fg">
        Skrzynka w Nexusie
      </h3>
      <p className="mt-1 text-sm text-muted">
        Własny adres w domenie <span className="font-mono text-fg">{stan.domena}</span>, od razu podłączony w module Poczta —
        bez wpisywania serwerów i haseł.
      </p>

      {powitanie && (
        <div role="status" className="mt-4 space-y-2 rounded-lg border border-success/40 bg-success-soft px-3.5 py-3">
          <p className="text-sm font-medium text-fg">Skrzynka działa. Twój adres:</p>
          <AdresSkrzynki adres={powitanie.adres} duzy />
          <OstrzezenieDomeny domena={stan.domena} />
          <p className="text-xs text-muted">Wiadomość powitalną znajdziesz w Odebranych.</p>
        </div>
      )}

      {stan.skrzynki.length > 0 && (
        <ul className="mt-4 space-y-3">
          {stan.skrzynki.map((skrzynka) => (
            <PozycjaSkrzynki key={skrzynka.id} skrzynka={skrzynka} serwer={stan.serwer} onZmiana={zmiana} />
          ))}
        </ul>
      )}

      {blad && <ErrorBanner message={blad} />}
      {stan.mozna_zalozyc ? (
        <Zakladanie
          stan={stan}
          onZalozona={(skrzynka) => {
            setPowitanie(skrzynka);
            zmiana();
          }}
        />
      ) : (
        stan.powod && <p className="mt-4 text-sm text-muted">{stan.powod}</p>
      )}
    </section>
  );
}
