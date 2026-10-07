// Konto Nexus Home przez trasy zaplecza `/api/auth/home/…`: logowanie, zakładanie konta i panel konta.

import { safeNext } from "./shell/route";

const TRASY_HOME = "/api/auth/home";

export const ADRES_ZALOZENIA_KONTA = `${TRASY_HOME}/zaloz-konto`;

/** Kotwice sekcji na stronie `/konto` w Nexus Home. */
export type SekcjaPaneluKonta = "profil" | "plan" | "bezpieczenstwo";

export function adresPaneluKonta(sekcja?: SekcjaPaneluKonta): string {
  return `${TRASY_HOME}/konto${sekcja ? `#${sekcja}` : ""}`;
}

export function adresLogowania(dalej?: string | null): string {
  const powrot = safeNext(dalej ?? null);
  return `${TRASY_HOME}/zaloguj${powrot ? `?${new URLSearchParams({ next: powrot })}` : ""}`;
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

/** Dawne strony kont portalu prowadzą dziś do Nexus Home; `null` dla każdego innego adresu. */
export function przeniesienieDoHome(pathname: string, search: string): string | null {
  const sciezka = pathname.replace(/\/+$/, "");
  if (sciezka === "/portal/konto") {
    return new URLSearchParams(search).get("widok") === "rejestracja" ? ADRES_ZALOZENIA_KONTA : adresPaneluKonta();
  }
  if (sciezka === "/portal/panel" || sciezka === "/portal/grupa") return adresPaneluKonta();
  return null;
}
