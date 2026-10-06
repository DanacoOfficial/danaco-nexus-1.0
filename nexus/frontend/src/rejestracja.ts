// Drogi do rejestracji: wezwania zakupu, ekran logowania i pasek konta próbnego prowadzą do jednego
// formularza (portal, /portal/konto?widok=rejestracja) z adresem powrotu. Po założeniu konta klient
// wraca tam, skąd przyszedł — najczęściej do wyboru planu — a serwer wydaje od razu sesję aplikacji,
// więc drugiego logowania nie ma.

import { safeNext, SCIEZKA } from "./shell/route";

export const ADRES_KONTA = "/portal/konto";

/** Formularz rejestracji z adresem powrotu i znacznikiem wezwania (`z`, do pomiaru lejka). */
export function adresRejestracji(dalej?: string | null, zrodlo = ""): string {
  const parametry = new URLSearchParams({ widok: "rejestracja" });
  const powrot = safeNext(dalej ?? null);
  if (powrot) parametry.set("next", powrot);
  if (zrodlo) parametry.set("z", zrodlo);
  return `${ADRES_KONTA}?${parametry}`;
}

/**
 * Wezwanie zakupu planu. Rozstrzyga okno aplikacji pod /zaloguj, bo tylko ono wie, czy przeglądarka
 * ma sesję: zalogowany trafia wprost do modułu Płatności, gość i konto próbne — do rejestracji.
 */
export function adresZakupu(plan: string, zrodlo: string): string {
  const parametry = new URLSearchParams({ widok: "rejestracja", next: `/m/platnosci?plan=${plan}`, z: zrodlo });
  return `/zaloguj?${parametry}`;
}

/** Adres formularza rejestracji dla wejścia /zaloguj?widok=rejestracja albo `null` dla zwykłego logowania. */
export function przekierowanieDoRejestracji(zapytanie: string): string | null {
  const parametry = new URLSearchParams(zapytanie);
  if (parametry.get("widok") !== "rejestracja") return null;
  return adresRejestracji(parametry.get("next"), parametry.get("z") ?? "");
}

/**
 * Co zrobić na /zaloguj po ustaleniu sesji: gość i konto próbne przy wezwaniu zakupu idą do
 * rejestracji, zalogowany klient wraca pod ?next= (albo do czatu), gość bez wezwania widzi logowanie.
 */
export function wejscieLogowania(
  zalogowany: boolean,
  gosc: boolean,
  zapytanie: string,
): { rejestracja: string } | { powrot: string } | null {
  const rejestracja = !zalogowany || gosc ? przekierowanieDoRejestracji(zapytanie) : null;
  if (rejestracja) return { rejestracja };
  if (zalogowany) return { powrot: safeNext(new URLSearchParams(zapytanie).get("next")) ?? SCIEZKA.czat };
  return null;
}

/** Czy adres powrotu obsługuje serwer (``/oauth/…`` dostawcy OIDC), a nie trasa okna aplikacji. */
export function powrotDoSerwera(adres: string): boolean {
  return adres.startsWith("/oauth/");
}

/** Parametry strony konta: widok startowy, bezpieczny adres powrotu i znacznik wezwania. */
export function parametryKonta(zapytanie: string): {
  widok: "rejestracja" | "odzyskiwanie" | "";
  dalej: string;
  zrodlo: string;
} {
  const parametry = new URLSearchParams(zapytanie);
  const widok = parametry.get("widok");
  return {
    widok: widok === "rejestracja" || widok === "odzyskiwanie" ? widok : "",
    dalej: safeNext(parametry.get("next")) ?? "",
    zrodlo: (parametry.get("z") ?? "").slice(0, 40),
  };
}
