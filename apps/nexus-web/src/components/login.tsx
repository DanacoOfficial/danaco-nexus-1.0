// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/login.tsx
// Responsibility:   Implements login.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Ekran logowania: przejście do logowania kontem Nexus Home i zakładanie konta.

import { ADRES_ZALOZENIA_KONTA, adresLogowania, adresPaneluKonta, BRAK_DOSTEPU, komunikatLogowania } from "../account-home";
import { ograniczonyRuch, useOtwarcie, ZnakRuchu } from "../motion";
import { safeNext, SCIEZKA } from "../shell/route";
import { Logo } from "./icons";

const PRZYCISK =
  "ui-nacisk flex h-11 w-full items-center justify-center rounded-md px-4 text-sm font-medium transition-colors";

/**
 * Dokąd wrócić po zalogowaniu: adres z ?next= albo ekran, na którym pojawiło się logowanie
 * (np. /m/pliki otwarte bez sesji). Sam ekran /zaloguj powrotu nie wyznacza.
 */
export function powrotPoLogowaniu(pathname: string, search: string): string | null {
  const parametry = new URLSearchParams(search);
  const zadany = safeNext(parametry.get("next"));
  if (zadany) return zadany;
  if (pathname === SCIEZKA.aplikacja || pathname === "/") return null;
  parametry.delete("blad");
  const zapytanie = parametry.toString();
  return `${pathname}${zapytanie ? `?${zapytanie}` : ""}`;
}

export function Login() {
  // Karta wchodzi dopiero po zejściu ekranu ładowania marki (`index.html`), jak strona produktu.
  const otwarcieTrwa = useOtwarcie(true);
  const { pathname, search } = typeof window === "undefined" ? { pathname: "/", search: "" } : window.location;
  const kod = new URLSearchParams(search).get("blad");
  const blad = komunikatLogowania(kod);

  return (
    <main
      className="logowanie safe-top safe-bottom relative flex min-h-full items-center justify-center overflow-hidden bg-app px-4"
      data-otwarcie={otwarcieTrwa ? "gra" : "po"}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_50%,color-mix(in_srgb,var(--raised)_70%,transparent)_0%,transparent_100%)]"
      />
      <section
        aria-labelledby="logowanie-tytul"
        className="logowanie-karta relative w-full max-w-sm rounded-xl border border-line bg-raised/95 p-7 shadow-[var(--shadow-floating)] backdrop-blur"
      >
        <div className="flex flex-col items-center text-center">
          {ograniczonyRuch() ? (
            <Logo size={56} className="glow-ai rounded-xl" />
          ) : (
            <ZnakRuchu moment="spoczynek" rozmiar={64} etykieta="Danaco Nexus" />
          )}
          <h1 id="logowanie-tytul" className="mt-4 text-xl font-semibold tracking-tight">
            Danaco Nexus
          </h1>
          <p className="mt-1 text-sm text-muted">
            Twój agent do dokumentów, zdjęć, plików i&nbsp;spraw codziennych
          </p>
        </div>
        {blad && (
          <div role="alert" className="mt-6 rounded-md border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {blad}
            {kod === BRAK_DOSTEPU && (
              <>
                {" "}
                <a href={adresPaneluKonta("plan")} className="font-medium underline">
                  Otwórz panel konta
                </a>
              </>
            )}
          </div>
        )}
        <a
          href={adresLogowania(powrotPoLogowaniu(pathname, search))}
          className={`${PRZYCISK} mt-7 bg-accent-fill text-on-accent shadow-soft hover:bg-accent-fill-hover`}
        >
          Zaloguj się
        </a>
        <p className="mt-3 text-center text-xs text-muted">Logujesz się kontem Danaco Nexus Home.</p>
        <nav aria-label="Konto" className="mt-6 flex flex-col items-center gap-2 text-sm">
          <p className="text-muted">
            Nie masz konta?{" "}
            <a href={ADRES_ZALOZENIA_KONTA} className="font-medium odsylacz-w-tekscie">
              Załóż konto
            </a>
          </p>
        </nav>
      </section>
    </main>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
