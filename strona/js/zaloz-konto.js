import { zadanie, parametrNext, przejdzZatwierdzony, adresZNext } from "./api.js";
import { podlaczPokazywanieHasla } from "./formularz.js";
import { formularzRejestracji } from "./konto-formularze.js";

const next = parametrNext();
const formularz = document.getElementById("rejestracja-formularz");
const ladowanie = document.querySelector("[data-ladowanie]");
const zamkniete = document.querySelector("[data-rejestracja-zamknieta]");

document.querySelectorAll("[data-link-next]").forEach((link) => {
  link.setAttribute("href", adresZNext(link.getAttribute("href"), next));
});
podlaczPokazywanieHasla(formularz);
formularzRejestracji(formularz, next);

const [sesja, stan] = await Promise.all([
  zadanie("GET", adresZNext("/api/konto/sesja", next)),
  zadanie("GET", "/api/konto/stan"),
]);
if (sesja.ok && sesja.dane.konto) {
  przejdzZatwierdzony(sesja.dane.dalej);
} else {
  ladowanie.hidden = true;
  if (stan.ok && stan.dane.registration_open === false) {
    zamkniete.hidden = false;
  } else {
    formularz.hidden = false;
    formularz.querySelector("input").focus();
  }
}
