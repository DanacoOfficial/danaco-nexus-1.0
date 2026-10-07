import { zadanie } from "./api.js";
import { podlaczPokazywanieHasla } from "./formularz.js";
import { formularzLogowania, formularzRejestracji } from "./konto-formularze.js";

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

  // Zalogowany odwiedzający zamiast „Zaloguj się” widzi przejście do konta.
  zadanie("GET", "/api/konto/sesja").then((wynik) => {
    if (!wynik.ok || !wynik.dane.konto) return;
    document.querySelectorAll("[data-gosc]").forEach((el) => { el.hidden = true; });
    document.querySelectorAll("[data-zalogowany]").forEach((el) => { el.hidden = false; });
  });
})();
