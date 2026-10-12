const ADRES_CENNIKA = "/api/konto/platnosci/cennik";
const PLAN_DOMYSLNY = "free";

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
 * Wybór planu przy rejestracji. Plany pochodzą z cennika serwera (`GET /api/konto/platnosci/cennik`); wybór trafia
 * do ukrytych pól `plan` i `okres` formularza. Plan płatny nie obciąża karty przy rejestracji: konto działa na
 * planie bezpłatnym, a płatność zaczyna się na stronie planów po założeniu konta.
 * Bez odpowiedzi cennika komponent się nie pokazuje, a rejestracja zakłada konto na planie bezpłatnym.
 */
export async function zamontuj(korzen, kontekst) {
  const { zadanie } = kontekst;
  const plan = ukryte("plan", PLAN_DOMYSLNY);
  const okres = ukryte("okres", "miesiac");
  korzen.classList.add("wybor-planu");
  korzen.append(plan, okres);
  const wynik = await zadanie("GET", ADRES_CENNIKA);
  if (!wynik.ok || !Array.isArray(wynik.dane.plany) || wynik.dane.plany.length < 2) return;

  const format = new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: (wynik.dane.waluta || "pln").toUpperCase(),
  });
  const opis = element("legend", "wybor-planu-tytul", "Plan");
  const pole = element("fieldset", "wybor-planu-pole");
  pole.append(opis);
  const lista = element("div", "wybor-planu-lista");
  lista.setAttribute("role", "radiogroup");
  lista.setAttribute("aria-label", "Plan");
  const podpowiedz = element("p", "podpowiedz wybor-planu-podpowiedz");
  podpowiedz.setAttribute("role", "status");

  const przyciski = new Map();
  const wybierz = (kod, platny) => {
    plan.value = kod;
    przyciski.forEach((przycisk, klucz) => przycisk.setAttribute("aria-checked", String(klucz === kod)));
    podpowiedz.textContent = platny
      ? "Konto zacznie na planie bezpłatnym. Płatność ustawisz zaraz po założeniu konta, a plan włączy się po opłaceniu."
      : "Plan możesz zmienić w każdej chwili w panelu konta.";
  };

  wynik.dane.plany
    .filter((p) => dostepnyWRejestracji(p))
    .forEach((p) => {
      const platny = !p.bezplatny;
      const przycisk = element("button", "wybor-planu-opcja");
      przycisk.type = "button";
      przycisk.setAttribute("role", "radio");
      const cena = platny ? `${format.format(p.cena_miesiac_gr / 100)} netto miesięcznie` : "Bez opłat";
      przycisk.append(element("span", "wybor-planu-nazwa", p.nazwa), element("span", "wybor-planu-cena", cena));
      przycisk.addEventListener("click", () => wybierz(p.kod, platny));
      przyciski.set(p.kod, przycisk);
      lista.append(przycisk);
    });
  pole.append(lista, podpowiedz);
  korzen.append(pole);
  wybierz(PLAN_DOMYSLNY, false);
  korzen.hidden = false;
}

function dostepnyWRejestracji(plan) {
  return plan.bezplatny || Boolean(plan.do_kupienia && plan.do_kupienia.miesiac);
}
