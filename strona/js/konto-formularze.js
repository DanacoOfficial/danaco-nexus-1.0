import { zadanie, przejdzZatwierdzony } from "./api.js";
import { podlaczFormularz } from "./formularz.js";

export function formularzLogowania(formularz, next = "") {
  podlaczFormularz(formularz, async (dane) => {
    const wynik = await zadanie("POST", "/api/konto/logowanie", { email: dane.email, password: dane.haslo, next });
    if (!wynik.ok) return { blad: wynik.komunikat };
    przejdzZatwierdzony(wynik.dane.dalej);
    return { dalej: true };
  });
}

export function formularzRejestracji(formularz, next = "") {
  podlaczFormularz(formularz, async (dane) => {
    const wynik = await zadanie("POST", "/api/konto/rejestracja", {
      email: dane.email,
      password: dane.haslo,
      name: dane.name || "",
      zgoda: dane.zgoda === true,
      next,
    });
    if (!wynik.ok) return { blad: wynik.komunikat };
    przejdzZatwierdzony(wynik.dane.dalej);
    return { dalej: true };
  });
}
