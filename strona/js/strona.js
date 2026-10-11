import { zamontujCennik } from "./cennik.js";
import { podlaczPokazywanieHasla } from "./formularz.js";
import { formularzLogowania, formularzRejestracji } from "./konto-formularze.js";
import { pokazStanKonta, podlaczMenu } from "./menu-sesja.js";
import { uzupelnijKarty } from "./produkt-karta.js";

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

  let zalogowany = false;
  const odnosnikPlanu = (plan) => {
    const odnosnik = document.createElement("a");
    odnosnik.className = "przycisk przycisk--drugi przycisk--maly";
    if (!zalogowany) {
      odnosnik.href = "#konto";
      odnosnik.textContent = "Załóż konto";
    } else if (plan.bezplatny) {
      odnosnik.href = "/konto";
      odnosnik.textContent = "Twoje konto";
    } else {
      odnosnik.href = "/konto/plany";
      odnosnik.textContent = "Wybierz plan";
    }
    odnosnik.setAttribute("aria-label", `${odnosnik.textContent}: ${plan.nazwa}`);
    return odnosnik;
  };
  const cennik = zamontujCennik(document.querySelector("[data-cennik]"), {
    akcja: odnosnikPlanu,
    poWczytaniu: uzupelnijKarty,
  });

  pokazStanKonta().then((jestZalogowany) => {
    if (!jestZalogowany) return;
    zalogowany = true;
    cennik.odswiez();
  });
})();
