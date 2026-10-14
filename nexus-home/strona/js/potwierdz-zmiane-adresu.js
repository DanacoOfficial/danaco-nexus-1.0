import { zadanie } from "./api.js";
import { tokenOdsylacza } from "./token-odsylacza.js";

const ladowanie = document.querySelector("[data-ladowanie]");
const gotowe = document.querySelector("[data-gotowe]");
const blad = document.querySelector("[data-blad]");
const ponow = document.querySelector("[data-ponow]");
const token = tokenOdsylacza();

async function potwierdz() {
  blad.hidden = true;
  ladowanie.hidden = false;
  const wynik = token
    ? await zadanie("POST", "/api/konto/zmiana-adresu/potwierdzenie", { token })
    : { ok: false, status: 422, komunikat: "Odsyłacz jest niepełny. Otwórz go z wiadomości jeszcze raz." };
  ladowanie.hidden = true;
  if (wynik.ok) {
    document.querySelector("[data-opis-gotowe]").textContent =
      `Konto ma teraz adres ${wynik.dane.email}. Wszystkie sesje i aplikacje wylogowano, więc zaloguj się nowym adresem.`;
    gotowe.hidden = false;
    return;
  }
  document.querySelector("[data-komunikat]").textContent = wynik.komunikat;
  // Ponowienie ma sens tylko po błędzie połączenia albo serwera; odsyłacz zużyty się nie naprawi.
  ponow.hidden = !(wynik.status === 0 || wynik.status >= 500);
  blad.hidden = false;
}

ponow.addEventListener("click", potwierdz);
potwierdz();
