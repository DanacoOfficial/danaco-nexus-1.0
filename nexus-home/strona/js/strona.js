import { podlaczPokazywanieHasla } from "./formularz.js";
import { formularzLogowania, formularzRejestracji } from "./konto-formularze.js";
import { pokazStanKonta, podlaczMenu } from "./menu-sesja.js";

(() => {
  const ustawMenu = podlaczMenu();

  const okno = document.getElementById("logowanie");
  document.querySelectorAll("[data-otworz-logowanie]").forEach((el) => el.addEventListener("click", (e) => {
    e.preventDefault();
    ustawMenu(false);
    if (!okno.open) okno.showModal();
    okno.querySelector("input").focus();
  }));
  okno.querySelectorAll("[data-zamknij]").forEach((el) => el.addEventListener("click", () => okno.close()));
  okno.addEventListener("click", (e) => { if (e.target === okno) okno.close(); });

  podlaczPokazywanieHasla();
  formularzLogowania(okno.querySelector("form"));
  formularzRejestracji(document.getElementById("rejestracja"));
  pokazStanKonta();
})();
