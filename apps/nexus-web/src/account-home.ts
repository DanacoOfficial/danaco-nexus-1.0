// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/account-home.ts
// Responsibility:   Implements account-home.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Konto Nexus Home przez trasy zaplecza `/api/auth/home/…`: logowanie, zakładanie konta i panel konta,
// oraz adresy strony platformy (plany, dokumenty prawne, kontakt) — umowa planów platformy z 07.10.2026.

import { safeNext } from "./shell/route";

const TRASY_HOME = "/api/auth/home";

/** Strona platformy Nexus Home: konto, plany, płatności, dokumenty prawne i kontakt. */
export const ADRES_PLATFORMY = "https://danaco-nexus.pl";
/** Wybór planu w panelu konta Nexus Home. */
export const ADRES_PLANOW = `${ADRES_PLATFORMY}/account/plans`;
/** Dokumenty prawne i kontakt — wspólne dla wszystkich aplikacji platformy. */
export const DOKUMENTY_PLATFORMY = {
  regulamin: `${ADRES_PLATFORMY}/terms`,
  prywatnosc: `${ADRES_PLATFORMY}/privacy`,
  cookies: `${ADRES_PLATFORMY}/cookies`,
  kontakt: `${ADRES_PLATFORMY}/contact`,
} as const;
/** Kod odmowy 402 dla konta, którego plan nie obejmuje asystenta Nexus. */
export const KOD_WYMAGANY_PLAN = "wymagany_plan_z_asystentem";

export const ADRES_ZALOZENIA_KONTA = `${TRASY_HOME}/create-account`;

/** Kotwice sekcji na stronie `/konto` w Nexus Home. */
export type SekcjaPaneluKonta = "profil" | "plan" | "bezpieczenstwo";

export function adresPaneluKonta(sekcja?: SekcjaPaneluKonta): string {
  return `${TRASY_HOME}/account${sekcja ? `#${sekcja}` : ""}`;
}

export function adresLogowania(dalej?: string | null): string {
  const powrot = safeNext(dalej ?? null);
  return `${TRASY_HOME}/login${powrot ? `?${new URLSearchParams({ next: powrot })}` : ""}`;
}

export const BRAK_DOSTEPU = "brak-dostepu";

const KOMUNIKATY_LOGOWANIA: Record<string, string> = {
  wygaslo: "Logowanie trwało zbyt długo albo zostało przerwane. Zaloguj się ponownie.",
  przerwane: "Logowanie zostało przerwane. Zaloguj się ponownie.",
  niepotwierdzone: "Nie udało się potwierdzić logowania. Zaloguj się ponownie.",
  "obcy-serwer": "Nie udało się potwierdzić logowania. Zaloguj się ponownie.",
  niedostepne: "Logowanie jest chwilowo niedostępne. Spróbuj za kilka minut.",
  [BRAK_DOSTEPU]: "To konto nie ma dostępu do Danaco Nexus. Sprawdź plan w panelu konta.",
};

/** Komunikat dla kodu z `/zaloguj?blad=…`; brak kodu daje pusty napis. */
export function komunikatLogowania(kod: string | null): string {
  if (!kod) return "";
  return KOMUNIKATY_LOGOWANIA[kod] ?? "Logowanie nie powiodło się. Zaloguj się ponownie.";
}

/** Dawne adresy przeniesione do Nexus Home (te same przekierowania 301 robi serwer). */
const PRZENIESIONE: Record<string, string> = {
  "/wyprobuj": ADRES_ZALOZENIA_KONTA,
  "/portal/regulamin": DOKUMENTY_PLATFORMY.regulamin,
  "/portal/prywatnosc": DOKUMENTY_PLATFORMY.prywatnosc,
  "/portal/cookies": DOKUMENTY_PLATFORMY.cookies,
  "/portal/kontakt": DOKUMENTY_PLATFORMY.kontakt,
};

/** Dawne strony kont portalu, wejścia bez konta i dokumentów prowadzą dziś do Nexus Home; `null` dla innych. */
export function przeniesienieDoHome(pathname: string, search: string): string | null {
  const sciezka = pathname.replace(/\/+$/, "");
  if (PRZENIESIONE[sciezka]) return PRZENIESIONE[sciezka];
  if (sciezka === "/portal/konto") {
    return new URLSearchParams(search).get("widok") === "rejestracja" ? ADRES_ZALOZENIA_KONTA : adresPaneluKonta();
  }
  if (sciezka === "/portal/panel" || sciezka === "/portal/grupa") return adresPaneluKonta();
  return null;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
