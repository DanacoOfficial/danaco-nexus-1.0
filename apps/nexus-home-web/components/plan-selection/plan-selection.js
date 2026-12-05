// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-home-web/components/plan-selection/plan-selection.js
// Responsibility:   Implements plan-selection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
const ADRES_CENNIKA = "/api/account/payments/pricing";
const PLAN_DOMYSLNY = "free";
const OKRESY = [
  { kod: "miesiac", etykieta: "Miesięcznie" },
  { kod: "rok", etykieta: "Rocznie" },
];

const element = (znacznik, klasa, tekst) => {
  const wezel = document.createElement(znacznik);
  if (klasa) wezel.className = klasa;
  if (tekst !== undefined) wezel.textContent = tekst;
  return wezel;
};

const ukryte = (nazwa, wartosc) => {
  const pole = document.createElement("input");
  pole.type = "hidden";
  pole.name = nazwa;
  pole.value = wartosc;
  return pole;
};

/**
 * Wybór planu i okresu rozliczeniowego przy rejestracji. Plany pochodzą z cennika serwera
 * (`GET /api/account/payments/pricing`); wybór trafia do ukrytych pól `plan` i `okres` formularza. Plan płatny nie
 * obciąża karty przy rejestracji: konto działa na planie bezpłatnym, a płatność zaczyna się na stronie planów po
 * założeniu konta, gdzie wybrany plan i okres są podświetlone.
 * Bez odpowiedzi cennika komponent się nie pokazuje, a rejestracja zakłada konto na planie bezpłatnym.
 */
export async function zamontuj(korzen, kontekst) {
  const { zadanie } = kontekst;
  const plan = ukryte("plan", PLAN_DOMYSLNY);
  const okres = ukryte("okres", "miesiac");
  korzen.classList.add("plan-selection");
  korzen.append(plan, okres);
  const wynik = await zadanie("GET", ADRES_CENNIKA);
  if (!wynik.ok || !Array.isArray(wynik.dane.plany) || wynik.dane.plany.length < 2) return;

  const format = new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: (wynik.dane.waluta || "pln").toUpperCase(),
  });
  const pole = element("fieldset", "wybor-planu-pole");
  pole.append(element("legend", "wybor-planu-tytul", "Plan"));
  const lista = element("div", "wybor-planu-lista");
  lista.setAttribute("role", "group");
  lista.setAttribute("aria-label", "Plan");
  const okresy = element("div", "wybor-planu-okresy");
  okresy.setAttribute("role", "group");
  okresy.setAttribute("aria-label", "Okres rozliczeniowy");
  okresy.hidden = true;
  const podpowiedz = element("p", "podpowiedz wybor-planu-podpowiedz");
  podpowiedz.setAttribute("role", "status");

  const plany = wynik.dane.plany.filter((p) => dostepnyWRejestracji(p));
  const przyciskiPlanow = new Map();
  const przyciskiOkresow = new Map();
  const wybrany = () => plany.find((p) => p.kod === plan.value);
  const cena = (p, kodOkresu) => {
    if (p.bezplatny) return "Bez opłat";
    const grosze = kodOkresu === "rok" ? p.cena_rok_gr : p.cena_miesiac_gr;
    return `${format.format(grosze / 100)} netto ${kodOkresu === "rok" ? "rocznie" : "miesięcznie"}`;
  };

  const odswiez = () => {
    const p = wybrany();
    const platny = Boolean(p) && !p.bezplatny;
    przyciskiPlanow.forEach((przycisk, kod) => {
      przycisk.setAttribute("aria-pressed", String(kod === plan.value));
      przycisk.querySelector(".wybor-planu-cena").textContent = cena(
        plany.find((q) => q.kod === kod),
        okres.value,
      );
    });
    przyciskiOkresow.forEach((przycisk, kod) => przycisk.setAttribute("aria-pressed", String(kod === okres.value)));
    okresy.hidden = !platny;
    podpowiedz.textContent = platny
      ? "Konto zacznie na planie bezpłatnym. Płatność ustawisz zaraz po założeniu konta, a plan włączy się po opłaceniu."
      : "Plan możesz zmienić w każdej chwili w panelu konta.";
  };

  plany.forEach((p) => {
    const przycisk = element("button", "wybor-planu-opcja");
    przycisk.type = "button";
    przycisk.append(element("span", "wybor-planu-nazwa", p.nazwa), element("span", "wybor-planu-cena"));
    przycisk.addEventListener("click", () => {
      plan.value = p.kod;
      odswiez();
    });
    przyciskiPlanow.set(p.kod, przycisk);
    lista.append(przycisk);
  });
  OKRESY.forEach(({ kod, etykieta }) => {
    const przycisk = element("button", "wybor-planu-okres", etykieta);
    przycisk.type = "button";
    przycisk.addEventListener("click", () => {
      okres.value = kod;
      odswiez();
    });
    przyciskiOkresow.set(kod, przycisk);
    okresy.append(przycisk);
  });
  pole.append(lista, okresy, podpowiedz);
  korzen.append(pole);
  odswiez();
  korzen.hidden = false;
}

function dostepnyWRejestracji(plan) {
  return plan.bezplatny || Boolean(plan.do_kupienia && (plan.do_kupienia.miesiac || plan.do_kupienia.rok));
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
