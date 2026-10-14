import { zadanie, przejdzZatwierdzony } from "./api.js";
import { podlaczFormularz } from "./formularz.js";

// `poMfa({ wyzwanie, metody })` wywołuje się, gdy konto wymaga drugiego składnika: sesja powstaje dopiero po nim.
export function formularzLogowania(formularz, next = "", poMfa = null) {
  podlaczFormularz(formularz, async (dane) => {
    const wynik = await zadanie("POST", "/api/konto/logowanie", { email: dane.email, password: dane.haslo, next });
    if (!wynik.ok) return { blad: wynik.komunikat };
    if (wynik.dane.mfa && poMfa) {
      poMfa(wynik.dane);
      return { dalej: true };
    }
    przejdzZatwierdzony(wynik.dane.dalej);
    return { dalej: true };
  });
}

// `odpowiedzCaptcha()` zwraca token Turnstile (pusty, gdy etap nie wymaga captcha); `odswiezCaptcha()` odnawia widżet po błędzie.
export function formularzRejestracji(formularz, next = "", captcha = { odpowiedz: () => "", odswiez: () => {} }) {
  podlaczFormularz(formularz, async (dane) => {
    const wynik = await zadanie("POST", "/api/konto/rejestracja", {
      email: dane.email || "",
      nazwa: dane.nazwa || "",
      email_kontaktowy: dane.email_kontaktowy || "",
      plan: dane.plan || "",
      okres: dane.okres || "",
      password: dane.haslo,
      name: dane.name || "",
      zgoda: dane.zgoda === true,
      captcha: captcha.odpowiedz(),
      next,
    });
    if (!wynik.ok) {
      captcha.odswiez();
      return { blad: wynik.komunikat };
    }
    przejdzZatwierdzony(wynik.dane.dalej);
    return { dalej: true };
  });
}
