// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/mail/mailbox-nexus.tsx
// Responsibility:   Implements mailbox-nexus.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Skrzynka w domenie Nexusa (nexus.mail.pl): odesłanie do skrzynki konta Nexus Home (adres z przyciskiem „Kopiuj”)
// oraz obsługa skrzynek założonych wcześniej przez Nexusa — hasła aplikacji do programów pocztowych, eksport
// i usunięcie. Nexus nie zakłada skrzynek: skrzynkę ma konto od rejestracji w Nexus Home.
//
// Obca firma ma domenę nexus.pl z działającą pocztą, więc adres skrzynki pokazujemy zawsze
// w całości, z przyciskiem kopiowania i z ostrzeżeniem o końcówce — wiadomości wysłane na
// „…@nexus.pl” trafiłyby do kogoś innego. Bez adresu konta i bez skrzynek sekcja się nie pokazuje.

import { useEffect, useState, type FormEvent } from "react";
import { describe as opisBledu } from "../_office/http";
import { copyText, ErrorBanner, Field, inputClass, Modal } from "../_office/ui";
import {
  DOMENA_OBCA,
  rozmiar,
  skrzynkiApi,
  type NoweHasloAplikacji,
  type SerwerPoczty,
  type SkrzynkaNexusa as Skrzynka,
  type StanSkrzynek,
} from "./api";

import { Button } from "../../ui";
/** Przycisk kopiujący pełny adres do schowka. */
export function KopiujAdres({ adres }: { adres: string }) {
  const [skopiowano, setSkopiowano] = useState(false);
  useEffect(() => {
    if (!skopiowano) return;
    const zegar = window.setTimeout(() => setSkopiowano(false), 2000);
    return () => window.clearTimeout(zegar);
  }, [skopiowano]);
  return (
    <Button
      variant="ghost"
      aria-label={`Kopiuj adres ${adres}`}
      onClick={() => void copyText(adres).then(() => setSkopiowano(true))}
    >
      {skopiowano ? "Skopiowano" : "Kopiuj"}
    </Button>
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
      Adres kończy się na <strong className="text-fg">@{domena}</strong> – nie na @{DOMENA_OBCA}. Domena {DOMENA_OBCA}{" "}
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
    <span className="text-xs text-muted">
      Wstrzymana wcześniej: poczta nie ma limitów zależnych od planu, więc skrzynka wróci do pracy przy najbliższym
      uzgodnieniu.
    </span>
  );
}

function UstawieniaProgramu({ haslo, serwer }: { haslo: NoweHasloAplikacji; serwer: SerwerPoczty }) {
  return (
    <div role="status" className="mt-3 space-y-2 rounded-lg border border-success/40 bg-success-soft px-3.5 py-3 text-sm">
      <p className="font-medium text-fg">Hasło aplikacji „{haslo.haslo.etykieta}” – widzisz je tylko teraz:</p>
      <span className="inline-flex max-w-full flex-wrap items-center gap-1">
        <code className="break-all rounded bg-app px-2 py-1 font-mono text-fg">{haslo.tajne}</code>
        <Button variant="ghost" onClick={() => void copyText(haslo.tajne)}>
          Kopiuj hasło
        </Button>
      </span>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted">
        <dt>Nazwa użytkownika</dt>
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
      {skrzynka.uzyte_bajty > 0 && (
        <p className="text-xs text-muted">
          Poczta zajmuje {rozmiar(skrzynka.uzyte_bajty)}; nie wlicza się do przestrzeni na pliki.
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
                  <Button
                    variant="ghost"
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
                  </Button>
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
            <Button variant="secondary" type="submit" disabled={zajety}>
              Utwórz hasło aplikacji
            </Button>
          </form>
          {noweHaslo && <UstawieniaProgramu haslo={noweHaslo} serwer={serwer} />}
        </div>
      )}

      {blad && <ErrorBanner message={blad} onClose={() => setBlad("")} />}
      {komunikat && <p className="text-xs text-success">{komunikat}</p>}

      {dostepna && (
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          <Button
            variant="secondary"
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
          </Button>
          <Button
            variant="secondary"
            disabled={zajety}
            onClick={() => {
              setPotwierdzenie("");
              setUsuwanie(true);
            }}
          >
            Usuń skrzynkę
          </Button>
        </div>
      )}

      {usuwanie && (
        <Modal
          title="Usunąć skrzynkę?"
          onClose={() => setUsuwanie(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setUsuwanie(false)}>
                Anuluj
              </Button>
              <Button
                variant="destructive"
                disabled={zajety || potwierdzenie.trim().toLowerCase() !== skrzynka.adres}
                onClick={() => void usun()}
              >
                Usuń skrzynkę i pocztę
              </Button>
            </>
          }
        >
          <div className="space-y-3 text-sm">
            <p>
              Skrzynka <strong className="font-mono break-all">{skrzynka.adres}</strong> zniknie razem z całą pocztą –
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

/** Odesłanie do skrzynki konta Nexus Home: Nexus nie zakłada skrzynek, skrzynkę ma konto od rejestracji. */
function SkrzynkaKonta({ stan }: { stan: StanSkrzynek }) {
  const konto = stan.skrzynka_konta;
  if (!konto.adres) return null;
  return (
    <div className="mt-4 space-y-2 rounded-lg border border-line bg-app px-3.5 py-3">
      <p className="text-sm font-medium text-fg">Twoja skrzynka to adres konta Nexus Home:</p>
      <AdresSkrzynki adres={konto.adres} duzy />
      {konto.w_domenie_nexusa && <OstrzezenieDomeny domena={stan.domena} />}
      <p className="text-xs text-muted">
        Adres konta jest jednocześnie skrzynką e-mail i kontem przeglądarki Nexus One. Skrzynkami zarządzasz na koncie
        Nexus Home – Nexus nie zakłada osobnych skrzynek.
      </p>
      {konto.panel_url && (
        <a className="text-sm text-accent underline" href={konto.panel_url} target="_blank" rel="noreferrer">
          Otwórz konto Nexus Home
        </a>
      )}
    </div>
  );
}

/** Sekcja „Skrzynka w Nexusie” w ustawieniach modułu Poczta. */
export function SkrzynkaNexusa({ onZmiana }: { onZmiana: () => void }) {
  const [stan, setStan] = useState<StanSkrzynek | null>(null);
  const [blad, setBlad] = useState("");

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

  if (!stan || (!stan.dostepne && !stan.skrzynka_konta.adres)) return null;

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
        Skrzynkę w domenie <span className="font-mono text-fg">{stan.domena}</span> ma Twoje konto Nexus Home od
        rejestracji.
      </p>

      <SkrzynkaKonta stan={stan} />

      {stan.skrzynki.length > 0 && (
        <ul className="mt-4 space-y-3">
          {stan.skrzynki.map((skrzynka) => (
            <PozycjaSkrzynki key={skrzynka.id} skrzynka={skrzynka} serwer={stan.serwer} onZmiana={zmiana} />
          ))}
        </ul>
      )}

      {blad && <ErrorBanner message={blad} />}
    </section>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
