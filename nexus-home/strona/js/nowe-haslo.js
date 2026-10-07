import { zadanie } from "./api.js";
import { podlaczFormularz, podlaczPokazywanieHasla } from "./formularz.js";
import { tokenOdsylacza } from "./token-odsylacza.js";

const formularz = document.getElementById("nowe-haslo-formularz");
const bezOdsylacza = document.querySelector("[data-bez-odsylacza]");
const gotowe = document.querySelector("[data-gotowe]");
const nowyOdsylacz = document.querySelector("[data-nowy-odsylacz]");
const token = tokenOdsylacza();

if (!token) {
  bezOdsylacza.hidden = false;
} else {
  podlaczPokazywanieHasla(formularz);
  podlaczFormularz(formularz, async (dane) => {
    const wynik = await zadanie("POST", "/api/konto/odzyskiwanie/haslo", { token, password: dane.nowe });
    if (!wynik.ok) {
      // Odsyłacz zużyty albo przeterminowany — jedyna droga dalej to nowy odsyłacz.
      nowyOdsylacz.hidden = !/odsyłacz/i.test(wynik.komunikat);
      return { blad: wynik.komunikat };
    }
    formularz.hidden = true;
    gotowe.hidden = false;
    document.getElementById("gotowe-tytul").focus();
    return { dalej: true };
  });
  formularz.hidden = false;
  formularz.querySelector("input").focus();
}
