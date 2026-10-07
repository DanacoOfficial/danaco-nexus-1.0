import { zadanie, parametrNext, przejdzZatwierdzony, adresZNext } from "./api.js";
import { podlaczPokazywanieHasla } from "./formularz.js";
import { formularzLogowania } from "./konto-formularze.js";

const next = parametrNext();
const formularz = document.getElementById("logowanie-formularz");
const ladowanie = document.querySelector("[data-ladowanie]");

document.querySelectorAll("[data-link-next]").forEach((link) => {
  link.setAttribute("href", adresZNext(link.getAttribute("href"), next));
});
podlaczPokazywanieHasla(formularz);
formularzLogowania(formularz, next);

const sesja = await zadanie("GET", adresZNext("/api/konto/sesja", next));
if (sesja.ok && sesja.dane.konto) {
  przejdzZatwierdzony(sesja.dane.dalej);
} else {
  ladowanie.hidden = true;
  formularz.hidden = false;
  formularz.querySelector("input").focus();
}
