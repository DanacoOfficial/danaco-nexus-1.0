import { planyZAsystentem, wymien } from "./cennik.js";

function wpisz(selektor, tekst) {
  const miejsce = document.querySelector(selektor);
  if (miejsce && tekst) miejsce.textContent = tekst;
}

/** Uzupełnia karty produktów informacją z katalogu planów; bez danych zostaje opis ogólny z HTML. */
export function uzupelnijKarty(cennik) {
  const asystent = planyZAsystentem(cennik);
  if (asystent.length) wpisz("[data-cennik-asystent]", `w planach ${wymien(asystent)}`);
}
