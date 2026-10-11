import { zadanie, parametrNext, przejdzZatwierdzony, adresZNext } from "./api.js";
import { podlaczPokazywanieHasla } from "./formularz.js";
import { formularzLogowania } from "./konto-formularze.js";
import { zamontuj as zamontujDrugiSkladnik } from "../komponenty/logowanie-drugi-skladnik/logowanie-drugi-skladnik.js";
import { zamontuj as zamontujKluczem } from "../komponenty/logowanie-kluczem/logowanie-kluczem.js";

const next = parametrNext();
const formularz = document.getElementById("logowanie-formularz");
const ladowanie = document.querySelector("[data-ladowanie]");
const kluczem = zamontujKluczem(document.querySelector('[data-komponent="logowanie-kluczem"]'), { next });
const drugiSkladnik = zamontujDrugiSkladnik(document.querySelector('[data-komponent="logowanie-drugi-skladnik"]'), {
  wroc: () => {
    formularz.hidden = false;
    formularz.querySelector("button[type=submit]").disabled = false;
    kluczem.pokaz(klucze);
    formularz.querySelector("input").focus();
  },
});

document.querySelectorAll("[data-link-next]").forEach((link) => {
  link.setAttribute("href", adresZNext(link.getAttribute("href"), next));
});
podlaczPokazywanieHasla(formularz);
formularzLogowania(formularz, next, (odpowiedz) => {
  formularz.hidden = true;
  kluczem.pokaz(false);
  drugiSkladnik.pokaz(odpowiedz);
});

// Aplikacja wymusiła ponowne logowanie (prompt=login, max_age, poziom uwierzytelnienia): zalogowana sesja
// nie zwalnia z formularza, bo powrót do aplikacji ma nastąpić dopiero po nowym logowaniu.
const wymuszone = next.includes("wymus_od=");
const [sesja, stan] = await Promise.all([
  zadanie("GET", adresZNext("/api/konto/sesja", next)),
  zadanie("GET", "/api/konto/stan"),
]);
const klucze = stan.ok && stan.dane.klucze_dostepu === true;
if (sesja.ok && sesja.dane.konto && !wymuszone) {
  przejdzZatwierdzony(sesja.dane.dalej);
} else {
  ladowanie.hidden = true;
  formularz.hidden = false;
  kluczem.pokaz(klucze);
  formularz.querySelector("input").focus();
}
