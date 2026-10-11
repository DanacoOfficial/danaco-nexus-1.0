import { planyZAsystentem, wymien } from "./cennik.js";

const liczba = new Intl.NumberFormat("pl-PL");

function zakres(cennik, nazwa) {
  const wartosci = cennik.plany.map((plan) => plan.limity && plan.limity[nazwa]).filter(Number.isFinite);
  return wartosci.length ? [Math.min(...wartosci), Math.max(...wartosci)] : null;
}

function wpisz(selektor, tekst) {
  const miejsce = document.querySelector(selektor);
  if (miejsce && tekst) miejsce.textContent = tekst;
}

/** Uzupełnia karty produktów liczbami z katalogu planów; bez danych zostaje opis ogólny z HTML. */
export function uzupelnijKarty(cennik) {
  const asystent = planyZAsystentem(cennik);
  if (asystent.length) wpisz("[data-cennik-asystent]", `w planach ${wymien(asystent)}`);

  const skrzynki = zakres(cennik, "skrzynki");
  if (skrzynki) {
    const [najmniej, najwiecej] = skrzynki;
    wpisz(
      "[data-poczta-skrzynki]",
      najmniej === najwiecej && najmniej === 1
        ? "Jeden adres @nexus.mail.pl na konto, w każdym planie."
        : `Od ${liczba.format(najmniej)} do ${liczba.format(najwiecej)} adresów @nexus.mail.pl, zależnie od planu.`,
    );
  }
  const wysylka = zakres(cennik, "poczta_wysylka_dzien");
  if (wysylka) {
    const [najmniej, najwiecej] = wysylka;
    wpisz(
      "[data-poczta-wysylka]",
      najmniej === najwiecej
        ? `${liczba.format(najmniej)} wiadomości dziennie.`
        : `Od ${liczba.format(najmniej)} do ${liczba.format(najwiecej)} wiadomości dziennie, zależnie od planu.`,
    );
  }
}
