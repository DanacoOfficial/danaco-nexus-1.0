import { zadanie } from "./api.js";
import { zamontujCennik } from "./cennik.js";
import { podlaczPokazywanieHasla } from "./formularz.js";
import { formularzLogowania, formularzRejestracji } from "./konto-formularze.js";
import { uzupelnijKarty } from "./produkt-karta.js";

(() => {
  const menu = document.querySelector("[data-menu]");
  const nawigacja = document.getElementById("nawigacja");
  const ustawMenu = (otwarte) => {
    menu.setAttribute("aria-expanded", String(otwarte));
    nawigacja.classList.toggle("otwarta", otwarte);
  };
  menu.addEventListener("click", () => ustawMenu(menu.getAttribute("aria-expanded") !== "true"));
  nawigacja.addEventListener("click", (e) => { if (e.target.closest("a")) ustawMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nawigacja.classList.contains("otwarta")) { ustawMenu(false); menu.focus(); }
  });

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

  // Zalogowany odwiedzający zamiast „Zaloguj się” widzi przejście do konta.
  zadanie("GET", "/api/konto/sesja").then((wynik) => {
    if (!wynik.ok || !wynik.dane.konto) return;
    zalogowany = true;
    document.querySelectorAll("[data-gosc]").forEach((el) => { el.hidden = true; });
    document.querySelectorAll("[data-zalogowany]").forEach((el) => { el.hidden = false; });
    cennik.odswiez();
  });
})();
